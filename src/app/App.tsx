import { useCallback, useEffect, useRef, useState } from 'react'
import { BatteryCharging, ChevronLeft, ChevronRight, Hand, RotateCcw, Settings, ShieldCheck, Sparkles, Square, Timer, Trophy } from 'lucide-react'
import Phaser from 'phaser'
import { createVisionRuntime, type VisionRuntime } from '../sensors/webcam/MediaPipeProvider'
import { CameraManager } from '../sensors/webcam/CameraManager'
import { HandWaveDetector } from '../sensors/detection/HandWaveDetector'
import { RunningDetector } from '../sensors/detection/RunningDetector'
import { KinectSensor, type KinectConnectionState } from '../sensors/kinect/KinectSensor'
import { SettingsView, type DisplayOrientation, type GameTheme } from './SettingsView'
import { soundFX } from './soundFX'
import type { CameraStatus, GamePhase, KinectSkeletonFrame } from '../types/game'

const CHARGE_PER_WAVE = 10
const CHARGE_PER_RUN_CYCLE = 4
const SCORE_CURVE = [
  [0, 100], [7, 100], [8, 98], [9, 97], [10, 96], [12, 94], [15, 90],
  [20, 84], [30, 72], [45, 54], [60, 36], [90, 15], [120, 5], [180, 1],
] as const

function scoreForElapsedSeconds(elapsedSeconds: number): number {
  for (let index = 1; index < SCORE_CURVE.length; index += 1) {
    const [endTime, endScore] = SCORE_CURVE[index]
    if (elapsedSeconds <= endTime) {
      const [startTime, startScore] = SCORE_CURVE[index - 1]
      const progress = (elapsedSeconds - startTime) / (endTime - startTime)
      return Math.max(1, Math.min(100, Math.round(startScore + (endScore - startScore) * progress)))
    }
  }
  return 1
}

function formatTime(totalSeconds: number): string {
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, '0')
  const s = String(totalSeconds % 60).padStart(2, '0')
  return `${m}:${s}`
}

class BatteryScene extends Phaser.Scene {
  private fill?: Phaser.GameObjects.Rectangle

  private charge = 0

  constructor() { super('battery') }

  create() {
    const { width, height } = this.scale
    this.add.rectangle(width / 2, height / 2, 210, 350, 0x202a24, 1).setStrokeStyle(2, 0x506354)
    this.add.rectangle(width / 2, 30, 72, 16, 0x506354)
    this.fill = this.add.rectangle(width / 2, height - 28, 176, 0xafff64).setOrigin(0.5, 1)
    this.renderCharge()
  }

  setCharge(value: number) { this.charge = Math.min(100, value); this.renderCharge() }

  private renderCharge() {
    if (!this.fill) return
    const amount = this.charge / 100 * 294
    this.fill.setSize(176, amount)
    this.fill.setFillStyle(this.charge >= 100 ? 0xd4ff58 : 0xafff64)
  }
}

export default function App() {
  const [view, setView] = useState<'game' | 'setting'>('game')

  // Theme state
  const [theme, setTheme] = useState<GameTheme>(() => {
    try {
      const saved = localStorage.getItem('kiosk_theme')
      return saved === 'juicy' ? 'juicy' : 'neon-green'
    } catch {
      return 'neon-green'
    }
  })

  // Sound state
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('kiosk_sound')
      return saved !== 'false'
    } catch {
      return true
    }
  })

  // Best Record state (seconds & score)
  const [bestRecord, setBestRecord] = useState<{ seconds: number; score: number } | null>(() => {
    try {
      const saved = localStorage.getItem('kiosk_best_record')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })

  // Last run time (completed time)
  const [lastRunTime, setLastRunTime] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem('kiosk_last_time')
      return saved ? Number(saved) : null
    } catch {
      return null
    }
  })

  const [orientation, setOrientation] = useState<DisplayOrientation>(() => {
    try {
      const saved = localStorage.getItem('kiosk_orientation')
      return (saved === 'portrait' || saved === 'landscape') ? saved : 'landscape'
    } catch {
      return 'landscape'
    }
  })

  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle')
  const [sensorMode, setSensorMode] = useState<'kinect' | 'webcam'>('kinect')
  const [kinectStatus, setKinectStatus] = useState<KinectConnectionState>('disconnected')
  const [kinectMessage, setKinectMessage] = useState('Bridge belum tersambung')
  const [calibrationMessage, setCalibrationMessage] = useState('Sambungkan Kinect untuk kalibrasi')
  const [latestKinectFrame, setLatestKinectFrame] = useState<KinectSkeletonFrame | null>(null)
  const [showKinectPreview, setShowKinectPreview] = useState(true)
  const [isKinectCalibrated, setIsKinectCalibrated] = useState(false)
  const [runCycles, setRunCycles] = useState(0)
  const [cameraMessage, setCameraMessage] = useState('Kamera belum dinyalakan')
  const [phase, setPhase] = useState<GamePhase>('welcome')
  const [sessionStopped, setSessionStopped] = useState(false)
  const [charge, setCharge] = useState(0)
  const [chargePulse, setChargePulse] = useState(0)
  const [waves, setWaves] = useState(0)
  const [finalScore, setFinalScore] = useState(0)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [countdown, setCountdown] = useState(3)
  const [showPreview, setShowPreview] = useState(true)
  const [cameraBusy, setCameraBusy] = useState(false)
  const [handDetected, setHandDetected] = useState(false)
  const [sensitivity, setSensitivity] = useState(0.12)
  const videoRef = useRef<HTMLVideoElement>(null)
  const landmarkCanvasRef = useRef<HTMLCanvasElement>(null)
  const cameraRef = useRef<CameraManager | null>(null)
  const visionRef = useRef<VisionRuntime | null>(null)
  const detectorRef = useRef(new HandWaveDetector())
  const runningDetectorRef = useRef(new RunningDetector())
  const kinectRef = useRef<KinectSensor | null>(null)
  const juicyLiquidCanvasRef = useRef<HTMLCanvasElement | null>(null)

  const isGameActive = phase === 'playing' || phase === 'countdown'

  const handleSelectOrientation = (mode: DisplayOrientation) => {
    setOrientation(mode)
    try {
      localStorage.setItem('kiosk_orientation', mode)
    } catch {
      // ignore
    }
  }

  const handleSelectTheme = (newTheme: GameTheme) => {
    setTheme(newTheme)
    try {
      localStorage.setItem('kiosk_theme', newTheme)
    } catch {
      // ignore
    }
  }

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev
      try {
        localStorage.setItem('kiosk_sound', String(next))
      } catch {
        // ignore
      }
      return next
    })
  }

  const toggleView = () => {
    if (isGameActive) return
    setView((v) => v === 'game' ? 'setting' : 'game')
  }

  const connectKinect = () => {
    const sensor = new KinectSensor((frame) => {
      setLatestKinectFrame(frame)
      const result = runningDetectorRef.current.update(frame)
      if (result === 'tracking-lost') {
        setIsKinectCalibrated(false)
        setCalibrationMessage('Skeleton tidak terlacak; berdiri penuh di depan sensor.')
      } else if (result === 'calibrating') {
        setIsKinectCalibrated(false)
        setCalibrationMessage('Kalibrasi postur... berdiri tegak selama 2 detik.')
      } else if (result === 'calibrated') {
        setIsKinectCalibrated(true)
        setCalibrationMessage('Kalibrasi siap; mulai berlari di tempat.')
      }
    }, (state, message) => {
      setKinectStatus(state)
      setKinectMessage(message)
      if (state !== 'connected') {
        setLatestKinectFrame(null)
        setIsKinectCalibrated(false)
      }
    })
    kinectRef.current?.stop()
    kinectRef.current = sensor
    void sensor.start().catch((error: unknown) => setKinectMessage(error instanceof Error ? error.message : 'Koneksi gagal.'))
  }

  const disconnectKinect = () => {
    kinectRef.current?.stop()
    kinectRef.current = null
    runningDetectorRef.current.resetCalibration()
    setKinectStatus('disconnected')
    setKinectMessage('Bridge diputuskan')
    setLatestKinectFrame(null)
    setIsKinectCalibrated(false)
  }

  const gameHostRef = useRef<HTMLDivElement>(null)
  const phaserRef = useRef<Phaser.Game | null>(null)
  const cameraRequestRef = useRef(0)
  const sensitivityRef = useRef(sensitivity)
  const phaseRef = useRef(phase)
  const sensorModeRef = useRef(sensorMode)
  const soundEnabledRef = useRef(soundEnabled)

  sensitivityRef.current = sensitivity
  phaseRef.current = phase
  sensorModeRef.current = sensorMode
  soundEnabledRef.current = soundEnabled

  useEffect(() => { phaserRef.current?.events.emit('charge', charge) }, [charge])

  useEffect(() => {
    if (theme !== 'juicy') return
    const canvas = juicyLiquidCanvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return

    let frameId = 0
    const resizeObserver = new ResizeObserver(() => {
      const bounds = canvas.getBoundingClientRect()
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.round(bounds.width * pixelRatio))
      canvas.height = Math.max(1, Math.round(bounds.height * pixelRatio))
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    })
    resizeObserver.observe(canvas)

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const drawWave = (now: number) => {
      const { width, height } = canvas.getBoundingClientRect()
      context.clearRect(0, 0, width, height)
      if (width > 0 && height > 0) {
        context.beginPath()
        for (let x = 0; x <= width; x += 3) {
          const y = 5 + Math.sin(x * 0.045 + now * 0.003) * 2.5 + Math.sin(x * 0.022 - now * 0.002) * 1.5
          if (x === 0) context.moveTo(x, y)
          else context.lineTo(x, y)
        }
        context.strokeStyle = 'rgba(255, 255, 255, 0.72)'
        context.lineWidth = 3
        context.lineCap = 'round'
        context.stroke()
      }
      if (!reducedMotion) frameId = window.requestAnimationFrame(drawWave)
    }

    drawWave(0)
    return () => {
      window.cancelAnimationFrame(frameId)
      resizeObserver.disconnect()
    }
  }, [theme])

  useEffect(() => {
    if (!gameHostRef.current) return
    const game = new Phaser.Game({
      type: Phaser.CANVAS,
      parent: gameHostRef.current,
      width: 240,
      height: 390,
      transparent: true,
      scene: [BatteryScene],
      render: { antialias: true, pixelArt: false },
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    })
    game.events.on('charge', (value: number) => (game.scene.getScene('battery') as BatteryScene).setCharge(value))
    phaserRef.current = game
    return () => { game.destroy(true); phaserRef.current = null }
  }, [])

  // Keep Phaser canvas properly refreshed when orientation or view changes
  useEffect(() => {
    if (!phaserRef.current) return
    const timer = setTimeout(() => {
      phaserRef.current?.scale.refresh()
      phaserRef.current?.events.emit('charge', charge)
    }, 60)
    return () => clearTimeout(timer)
  }, [orientation, view, charge])

  const stopCamera = useCallback(() => {
    cameraRequestRef.current += 1
    setCameraBusy(false)
    visionRef.current?.stop()
    visionRef.current = null
    cameraRef.current?.stop()
    cameraRef.current = null
    detectorRef.current.reset()
    setHandDetected(false)
    setCameraStatus('idle')
    setCameraMessage('Kamera belum dinyalakan')
  }, [])

  const startCamera = useCallback(async () => {
    if (!videoRef.current || !landmarkCanvasRef.current || cameraBusy) return
    setCameraBusy(true)
    const requestId = ++cameraRequestRef.current
    setCameraStatus('requesting')
    setCameraMessage('Meminta izin kamera...')
    try {
      const camera = new CameraManager()
      await camera.start(videoRef.current)
      if (requestId !== cameraRequestRef.current) { camera.stop(); return }
      cameraRef.current = camera
      setCameraStatus('active')
      setHandDetected(false)
      setCameraMessage('Kamera aktif — menyiapkan hand tracking...')
      try {
        const runtime = await createVisionRuntime(videoRef.current, landmarkCanvasRef.current, {
          onFrame: (frame) => detectorRef.current.update(frame, sensitivityRef.current),
          onHandPresenceChange: (detected) => {
            setHandDetected(detected)
            setCameraMessage(detected ? 'Tangan terdeteksi; lambaikan kiri-kanan.' : 'Tracking aktif; arahkan tangan ke kamera.')
          },
          onRuntimeError: (error) => setCameraMessage(error.message),
        })
        if (requestId !== cameraRequestRef.current) { runtime.stop(); return }
        visionRef.current = runtime
        setCameraMessage('Tracking aktif; arahkan tangan ke kamera.')
      } catch (error) {
        if (requestId !== cameraRequestRef.current) return
        setCameraMessage(error instanceof Error ? `Kamera aktif, tracking belum siap: ${error.message}` : 'Kamera aktif, tetapi tracking gagal disiapkan.')
      }
    } catch (error) {
      if (requestId !== cameraRequestRef.current) return
      stopCamera()
      const message = error instanceof Error ? error.message : 'Kamera gagal diakses.'
      setCameraStatus('error')
      setCameraMessage(message)
    } finally { if (requestId === cameraRequestRef.current) setCameraBusy(false) }
  }, [cameraBusy, stopCamera])

  useEffect(() => {
    const detector = runningDetectorRef.current
    const onCycle = (event: Event) => {
      const confidence = (event as CustomEvent<{ confidence: number }>).detail.confidence
      if (phaseRef.current !== 'playing' || sensorModeRef.current !== 'kinect' || confidence <= 0) return
      setRunCycles((value) => value + 1)
      setChargePulse((value) => value + 1)
      setCharge((value) => Math.min(100, value + CHARGE_PER_RUN_CYCLE))
      if (soundEnabledRef.current) soundFX.charge()
    }
    detector.addEventListener('run-cycle', onCycle)
    return () => detector.removeEventListener('run-cycle', onCycle)
  }, [])

  useEffect(() => () => kinectRef.current?.stop(), [])

  useEffect(() => {
    const detector = detectorRef.current
    const onWave = () => {
      if (phaseRef.current !== 'playing' || sensorModeRef.current !== 'webcam') return
      setWaves((value) => value + 1)
      setCharge((value) => Math.min(100, value + CHARGE_PER_WAVE))
      if (soundEnabledRef.current) soundFX.charge()
    }
    detector.addEventListener('wave', onWave)
    return () => detector.removeEventListener('wave', onWave)
  }, [])

  useEffect(() => () => stopCamera(), [stopCamera])

  useEffect(() => {
    if (phase !== 'countdown') return
    if (soundEnabledRef.current) soundFX.countdown(countdown === 1)
    if (countdown <= 0) { setPhase('playing'); return }
    const timer = window.setTimeout(() => setCountdown((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [phase, countdown])

  useEffect(() => {
    if (phase !== 'playing') return
    const timer = window.setInterval(() => setElapsedSeconds((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [phase])

  useEffect(() => {
    if (phase === 'playing' && charge >= 100) {
      const score = scoreForElapsedSeconds(elapsedSeconds)
      setFinalScore(score)
      setPhase('won')
      setLastRunTime(elapsedSeconds)
      try {
        localStorage.setItem('kiosk_last_time', String(elapsedSeconds))
      } catch {
        // ignore
      }

      // Check if new best record
      setBestRecord((prev) => {
        const isBetter = !prev || elapsedSeconds < prev.seconds
        if (isBetter) {
          const newRecord = { seconds: elapsedSeconds, score }
          try {
            localStorage.setItem('kiosk_best_record', JSON.stringify(newRecord))
          } catch {
            // ignore
          }
          return newRecord
        }
        return prev
      })

      if (soundEnabledRef.current) soundFX.win()
    }
  }, [charge, elapsedSeconds, phase])

  const beginGame = () => {
    if (sensorMode === 'kinect' && (kinectStatus !== 'connected' || !runningDetectorRef.current.isCalibrated)) {
      setCalibrationMessage(kinectStatus !== 'connected' ? 'Hubungkan Kinect Bridge terlebih dahulu.' : 'Tunggu kalibrasi postur 2 detik sebelum memulai.')
      return
    }
    if (sensorMode === 'webcam' && cameraStatus !== 'active') { setCameraMessage('Hubungkan webcam sebelum memulai mode ini.'); return }
    setCharge(0); setChargePulse(0); setWaves(0); setRunCycles(0); setFinalScore(0); setElapsedSeconds(0); setCountdown(3); detectorRef.current.reset(); setSessionStopped(false); setPhase('countdown')
  }

  const stopGame = () => {
    if (!isGameActive) return
    setSessionStopped(true)
    setPhase('welcome')
  }

  const minute = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')
  const second = String(elapsedSeconds % 60).padStart(2, '0')

  const neonStats = (
    <div className="game-stats">
              <div className="stat">
                <span className="stat-icon"><Timer size={16} /></span>
                <div>
                  <small>{phase === 'playing' || sessionStopped ? 'TIME' : 'WAKTU TEMPUH'}</small>
                  <strong>{phase === 'playing' || sessionStopped ? `${minute}:${second}` : lastRunTime !== null ? formatTime(lastRunTime) : '--:--'}</strong>
                </div>
              </div>
              <div className="stat-divider" />
              <div className="stat">
                <span className="stat-icon wave-icon"><Trophy size={16} /></span>
                <div>
                  <small>REKOR TERBAIK</small>
                  <strong>{bestRecord ? `${formatTime(bestRecord.seconds)} (${bestRecord.score} PTS)` : '--:--'}</strong>
                </div>
              </div>
              <div className="stat-divider" />
              <div className="stat">
                <span className="stat-icon wave-icon"><Hand size={16} /></span>
                <div>
                  <small>{sensorMode === 'kinect' ? 'RUN CYCLES' : 'WAVES'}</small>
                  <strong>{String(sensorMode === 'kinect' ? runCycles : waves).padStart(2, '0')} <small className="goal">RUNS</small></strong>
                </div>
              </div>
            {orientation === 'portrait' && (
        <div className="neon-session-controls">
          <button className="reset-button" onClick={beginGame} aria-label="Reset game" title="Reset game"><RotateCcw size={16} /></button>
          <button className="neon-stop-button" onClick={stopGame} disabled={!isGameActive} aria-label="Stop game" title="Stop and keep current progress"><Square size={14} fill="currentColor" /></button>
        </div>
      )}
    </div>
  )

  return <main className={`app-shell mode-${orientation} theme-${theme}`}>
    <div className="grain" aria-hidden="true" />
    <div className="orientation-indicator" aria-hidden="true" />

    {/* Background Glow Bubbles for Juicy theme */}
    {theme === 'juicy' && (
      <div className="bg-decor" aria-hidden="true">
        <div className="bg-bubble b1" />
        <div className="bg-bubble b2" />
        <div className="bg-bubble b3" />
        <div className="bg-bubble b4" />
      </div>
    )}

    {/* ── TOPBAR ── */}
    <header className="topbar">
      {theme === 'juicy' ? (
        <a className="brand" href="#home" onClick={(event) => { event.preventDefault(); setPhase('welcome') }}>
          <div className="logo-icon-juicy">⚡</div>
          <div className="logo-text-juicy">
            <h1>BATTERY <span>RUSH!</span></h1>
            <span className="tagline-juicy">🏃 Gerak Ceria • Isi Energi</span>
          </div>
        </a>
      ) : (
        <a className="brand" href="#home" onClick={(event) => { event.preventDefault(); setPhase('welcome') }}>
          <span className="brand-mark"><BatteryCharging size={19} /></span> VOLT / PLAY
        </a>
      )}
      <div className="topbar-right">
        {theme === 'juicy' ? (
          <span className="badge-mode">⏱️ Time</span>
        ) : (
          <span className="edition"><span className="live-dot" /> MOTION ARCADE <i>·</i> 001</span>
        )}
        <button
          className={`setting-toggle${isGameActive ? ' disabled' : ''}${view === 'setting' ? ' active' : ''}`}
          onClick={toggleView}
          disabled={isGameActive}
          aria-label={view === 'setting' ? 'Kembali ke game' : 'Buka setting'}
        >
          {theme === 'juicy' ? (
            view === 'setting' ? (
              <><ChevronLeft size={16} /> <span>Kembali ke Game</span></>
            ) : (
              <><span aria-hidden="true">&#9881;</span> <span>Pengaturan</span></>
            )
          ) : (
            view === 'setting' ? <><ChevronLeft size={16} /> <span>BACK TO GAME</span></> : <><Settings size={16} /> <span>SETTINGS</span></>
          )}
        </button>
      </div>
    </header>

    {/* GAME VIEW: Keep both theme trees mounted so Phaser is not destroyed on theme changes. */}
    <div className="game-view-container" style={{ display: view === 'game' ? 'contents' : 'none' }}>
      <div className="neon-green-layout" style={{ display: theme === 'neon-green' ? undefined : 'none' }}>
        <section className="stage">
          <div className="game-panel">
            <div className="panel-head">
              <div><span className="panel-label">LIVE CHALLENGE</span><span className="panel-title">Charge sequence</span></div>
              <span className="session-code">BR-001</span>
            </div>
            <div className="game-display">
              <div className="display-orbit orbit-one" /><div className="display-orbit orbit-two" />
              <div className="battery-wrap"><div className="phaser-holder" ref={gameHostRef} /><div className="battery-cap" /></div>
              <div className="charge-readout"><span className="charge-number">{String(charge).padStart(2, '0')}</span><span className="charge-unit">%</span></div>
              <div className="display-bottom"><span>ENERGY LEVEL</span><span>{charge < 30 ? 'LOW' : charge < 70 ? 'BUILDING' : 'ALMOST THERE'}</span></div>
              {phase === 'countdown' && <div className="countdown-overlay"><span>GET READY</span><strong>{countdown || 'GO!'}</strong></div>}
            </div>
            {orientation === 'portrait' && neonStats}
          </div>
          <aside className="side-rail"><span>MOVE TO CHARGE</span><div className="rail-mark"><span>01</span><i /></div><span>UNTIL FULL</span></aside>
        </section>

        <div className="neon-controls-column">
          {orientation === 'landscape' && neonStats}
          <div className="launch-row">
            <div className="launch-card">
              <div className="launch-orb"><span /></div>
              <span className="launch-kicker">READY WHEN YOU ARE</span>
              <button className="start-button" onClick={beginGame} disabled={phase === 'countdown' || phase === 'playing'}>
                <span>{phase === 'won' || phase === 'lost' ? 'PLAY AGAIN' : 'START GAME'}</span>
                <ChevronRight size={19} />
              </button>
              <p>
                <ShieldCheck size={12} />
                {sessionStopped
                  ? 'SESSION STOPPED - PROGRESS SAVED'
                  : sensorMode === 'kinect'
                    ? (kinectStatus === 'connected' ? calibrationMessage : 'Connect Kinect and complete calibration')
                    : (cameraStatus === 'active' ? 'WEBCAM TRACKING READY' : 'Connect webcam for webcam mode')}
              </p>
              {orientation === 'landscape' && (
                <div className="neon-session-controls">
                  <button className="reset-button" onClick={beginGame} aria-label="Reset game" title="Reset game"><RotateCcw size={16} /> RESET</button>
                  <button className="neon-stop-button" onClick={stopGame} disabled={!isGameActive} title="Stop and keep current progress"><Square size={14} fill="currentColor" /> STOP</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── TEMA 2: JUICY (CERIA & CERAH NEO-BRUTALISM) ── */}
      {theme === 'juicy' && (
        <main className="arcade-stage">
          {/* Panel Kiri: Tangki Baterai Ceria (Volt-kun) */}
          <section className="arcade-card battery-showcase">
            <div className="card-title-pill">
              <span>🔋</span> TANGKI BATERAI CERIA
            </div>

            <div className="battery-wrapper">
              <div className="battery-cap" />
              <div className="battery-body">
                <div className="glass-gloss" />
                {chargePulse > 0 && <div key={chargePulse} className="charge-burst battery-charge-burst" aria-hidden="true" />}
                <div
                  className={`battery-liquid-container ${
                    charge < 30 ? 'state-low' : charge < 70 ? 'state-mid' : 'state-high'
                  }`}
                  style={{ height: `${charge}%` }}
                >
                  <canvas ref={juicyLiquidCanvasRef} id="liquid-canvas" />
                </div>

                <div
                  className={`battery-face ${
                    charge < 30 ? 'face-drowsy' : charge < 70 ? 'face-smile' : charge < 95 ? 'face-hyped' : 'face-super'
                  }`}
                >
                  <div className="face-eyes">
                    <div className="eye left" />
                    <div className="eye right" />
                  </div>
                  <div className="face-cheeks">
                    <div className="cheek" />
                    <div className="cheek" />
                  </div>
                  <div className="face-mouth" />
                </div>
              </div>
            </div>

            <div className="meter-status-box">
              <div className="percent-display">
                <span id="percent-num">{charge}</span>
                <span className="percent-symbol">%</span>
              </div>
              <div className="voltage-pill">
                {(3.2 + (charge / 100) * 1.0).toFixed(2)}V • {Math.round(charge * 24)} / 2400 mAh
              </div>
            </div>
          </section>

          {/* Panel Kanan: Action Arena & Volt Runner Mascot Track */}
          <section className="arcade-card action-arena">
            {/* HUD Ribbon */}
            <div className="hud-ribbon">
              <div className="hud-tile">
                <div className="hud-label">WAKTU PENGISIAN</div>
                <div className="hud-val highlight">
                  {phase === 'playing' ? `${minute}:${second}` : lastRunTime !== null ? `${lastRunTime}s` : '0.0s'}
                </div>
              </div>
              <div className="hud-tile">
                <div className="hud-label">REKOR TERBAIK</div>
                <div className="hud-val">
                  {bestRecord ? `${bestRecord.seconds}s` : '--'}
                </div>
              </div>
              <div className="hud-tile">
                <div className="hud-label">{sensorMode === 'kinect' ? 'SIKLUS LARI' : 'AYUNAN TANGAN'}</div>
                <div className="hud-val">
                  {sensorMode === 'kinect' ? `${runCycles}x` : `${waves}x`}
                </div>
              </div>
            </div>

            {/* Runner Mascot Track (Volt Runner) */}
            <div className={`runner-track ${phase === 'playing' ? 'is-running is-fast' : ''}`}>
              {chargePulse > 0 && <div key={chargePulse} className="charge-burst runner-charge-burst" aria-hidden="true" />}
              <div className="speed-lines">
                <div className="line l1" />
                <div className="line l2" />
                <div className="line l3" />
              </div>

              <svg className="runner-character" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
                <ellipse cx="60" cy="110" rx="32" ry="7" fill="rgba(15, 23, 42, 0.2)" />
                <g className="leg-left">
                  <rect x="42" y="70" width="12" height="30" rx="6" fill="#0284C7" />
                  <ellipse cx="44" cy="102" rx="11" ry="6" fill="#F43F5E" />
                  <rect x="36" y="103" width="18" height="4" rx="2" fill="#FFFFFF" />
                </g>
                <g className="runner-torso">
                  <path d="M 40 46 L 80 46 L 76 80 L 44 80 Z" fill="#FACC15" stroke="#1E293B" strokeWidth="3" strokeLinejoin="round" />
                  <text x="60" y="67" fontSize="14" fontWeight="900" fill="#1E293B" textAnchor="middle" fontFamily="sans-serif">100</text>
                </g>
                <g className="leg-right">
                  <rect x="66" y="70" width="12" height="30" rx="6" fill="#0369A1" />
                  <ellipse cx="72" cy="102" rx="11" ry="6" fill="#F43F5E" />
                  <rect x="64" y="103" width="18" height="4" rx="2" fill="#FFFFFF" />
                </g>
                <g className="arm-left">
                  <rect x="32" y="48" width="10" height="24" rx="5" fill="#F59E0B" />
                  <circle cx="37" cy="74" r="6" fill="#FCD34D" />
                </g>
                <g className="runner-head">
                  <circle cx="60" cy="30" r="18" fill="#FDE68A" stroke="#1E293B" strokeWidth="3" />
                  <rect x="42" y="18" width="36" height="8" rx="4" fill="#06B6D4" stroke="#1E293B" strokeWidth="2" />
                  <polygon points="60,20 57,24 61,24 59,28 64,23 61,23" fill="#FFF" />
                  <circle cx="56" cy="30" r="2.8" fill="#1E293B" />
                  <circle cx="66" cy="30" r="2.8" fill="#1E293B" />
                  <circle cx="52" cy="35" r="3" fill="#FB7185" opacity="0.8" />
                  <circle cx="70" cy="35" r="3" fill="#FB7185" opacity="0.8" />
                  <path d="M 57 36 Q 61 41 65 36" fill="none" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
                </g>
                <g className="arm-right">
                  <rect x="78" y="48" width="10" height="24" rx="5" fill="#D97706" />
                  <circle cx="83" cy="74" r="6" fill="#FCD34D" />
                </g>
              </svg>

              <div className="treadmill-belt" />
            </div>

            {/* Status / Combo Banner */}
            <div className={`combo-banner ${phase === 'playing' ? 'running' : ''}`}>
              <span>
                {sessionStopped ? 'SESI DIHENTIKAN - PROGRES TERSIMPAN' : (phase === 'countdown'
                  ? '🔥 SIAP-SIAP... BERLARI DI TEMPAT!'
                  : phase === 'playing'
                    ? '🏃 TERUS BERLARI! SEMANGAT MENGISI ENERGI! ⚡'
                    : phase === 'won'
                      ? '🎉 BATERAI TERISI PENUH! 100% FULL! 🌟'
                      : sensorMode === 'kinect'
                        ? (kinectStatus === 'connected' ? '⚡ Tekan MULAI lalu lari di tempat untuk mengisi energi!' : '⚠️ Hubungkan Kinect Bridge di menu Pengaturan!')
                        : (cameraStatus === 'active' ? '⚡ Tekan MULAI lalu lambaikan tangan untuk mengisi energi!' : '⚠️ Aktifkan Kamera di menu Pengaturan!'))}
              </span>
            </div>

            {/* Primary Start & Secondary Controls */}
            <div className="charge-action-zone">
              <button
                className={`btn-charge-rush ${phase === 'playing' ? 'is-charging' : ''}`}
                onClick={beginGame}
                disabled={phase === 'countdown'}
                aria-label="Mulai mengisi baterai"
              >
                <div className="btn-charge-title">
                  <span>⚡</span>
                  <span>
                    {phase === 'won' || phase === 'lost'
                      ? 'MAIN LAGI!'
                      : phase === 'playing'
                        ? 'SEDANG MENGISI...'
                        : phase === 'countdown'
                          ? `SIAP... ${countdown}`
                          : 'MULAI'}
                  </span>
                  <span>⚡</span>
                </div>
                <div className="btn-charge-hint">
                  {phase === 'playing'
                    ? '🏃 Lari di tempat / ayunkan tanganmu sekarang!'
                    : ''}
                </div>
              </button>

              <div className="secondary-controls">
                <button className="sub-btn" onClick={beginGame} title="Kuras Baterai ke 0%">
                  <RotateCcw size={15} /> Kuras & Ulang
                </button>
                <button className="sub-btn stop-btn" onClick={stopGame} disabled={!isGameActive} title="Hentikan sesi dan simpan progres">
                  <Square size={14} fill="currentColor" /> Stop
                </button>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* Victory Celebration Modal for Juicy Theme */}
      {theme === 'juicy' && phase === 'won' && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-badge-crown">👑</div>
            <h2 className="modal-title">🎉 BATERAI TERISI PENUH! 🎉</h2>
            <p className="modal-subtitle">Energi maksimal tercapai! Luar biasa!</p>
            <div className="star-rating">
              <span className="star">⭐</span>
              <span className="star">⭐</span>
              <span className="star">⭐</span>
            </div>
            <div className="stats-grid">
              <div className="stat-item">
                <h4>Waktu Pengisian</h4>
                <p>{minute}:{second}</p>
              </div>
              <div className="stat-item">
                <h4>Status Energi</h4>
                <p style={{ color: '#10B981' }}>100% FULL</p>
              </div>
            </div>
            <button className="btn-play-again" onClick={beginGame}>
              ⚡ MAIN LAGI! ⚡
            </button>
          </div>
        </div>
      )}

      {theme === 'neon-green' && phase === 'won' && (
        <div className="neon-victory-overlay" role="dialog" aria-modal="true" aria-labelledby="neon-victory-title">
          <div className="neon-victory-card">
            <div className="neon-victory-orbit" aria-hidden="true"><Sparkles size={28} /></div>
            <span className="neon-victory-kicker">ENERGY CORE // 100%</span>
            <h2 id="neon-victory-title">CHARGE COMPLETE</h2>
            <p className="neon-victory-message">Battery fully charged. Excellent run.</p>
            <div className="neon-victory-stats">
              <div><small>FINAL SCORE</small><strong>{finalScore}<i>PTS</i></strong></div>
              <div><small>CHARGE TIME</small><strong>{minute}:{second}</strong></div>
              <div><small>BEST RECORD</small><strong>{bestRecord ? `${formatTime(bestRecord.seconds)} / ${bestRecord.score}` : '--:--'}</strong></div>
            </div>
            <button className="neon-victory-replay" onClick={beginGame}>
              <RotateCcw size={16} /> PLAY AGAIN
            </button>
          </div>
        </div>
      )}
    </div>

    {/* ── VIEW: SETTING (DOM tetap ada di memori agar video/webcam hand tracking tidak terputus) ── */}
    <div className="setting-view-container" style={{ display: view === 'setting' ? 'block' : 'none' }}>
      <SettingsView
        theme={theme}
        onSelectTheme={handleSelectTheme}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        orientation={orientation}
        onSelectOrientation={handleSelectOrientation}
        sensorMode={sensorMode}
        onSelectSensorMode={setSensorMode}
        isGameActive={isGameActive}
        kinectStatus={kinectStatus}
        kinectMessage={kinectMessage}
        calibrationMessage={calibrationMessage}
        latestKinectFrame={latestKinectFrame}
        showKinectPreview={showKinectPreview}
        isKinectCalibrated={isKinectCalibrated}
        onConnectKinect={connectKinect}
        onDisconnectKinect={disconnectKinect}
        onToggleKinectPreview={() => setShowKinectPreview((v) => !v)}
        cameraStatus={cameraStatus}
        cameraMessage={cameraMessage}
        cameraBusy={cameraBusy}
        showWebcamPreview={showPreview}
        handDetected={handDetected}
        videoRef={videoRef}
        landmarkCanvasRef={landmarkCanvasRef}
        onStartCamera={startCamera}
        onStopCamera={stopCamera}
        onToggleWebcamPreview={() => setShowPreview((v) => !v)}
        sensitivity={sensitivity}
        onChangeSensitivity={setSensitivity}
      />
    </div>

    <footer className="footer">
      <span>BATTERY RUSH <i>©</i> 2026</span>
      <span>NO DATA STORED <b>·</b> ALL PLAY, NO PLUG</span>
      <a href="#about" onClick={(event) => event.preventDefault()}>BUILT FOR MOVEMENT <ChevronRight size={12} /></a>
    </footer>
  </main>
}

