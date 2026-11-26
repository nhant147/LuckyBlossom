import { useEffect, useRef, useState } from 'react'
import { confirmGameDrawForSession, getGameSession, getReservedGameDraw, pauseGameSession, reserveGameDraw, type ConfirmedWinner, type GameSession, type ReservedGameDraw } from '../../services/gameDraws'
import type { Participant } from '../../services/participants'
import type { PrizeRound } from '../../services/prizeRounds'
import type { DisplaySettings } from '../../services/displaySettings'
import { DisplaySidePanel, type DisplayWinnerGroup } from './DisplaySidePanel'
import { DisplayLogoRow } from './DisplayLogoRow'

type Flower = Pick<Participant, 'id' | 'full_name' | 'department' | 'company'>
type Sprite = Flower & {
  x: number
  y: number
  slotAngle: number
  rotation: number
  rotationSpeed: number
  scale: number
}

type Props = {
  eventId: string
  eventName: string
  round: PrizeRound
  session: GameSession
  participants: Participant[]
  winnerIds: string[]
  roundWinnerCount: number
  latestWinnerName: string | null
  initialDraw: ReservedGameDraw | null
  displaySettings: DisplaySettings
  winnerGroups: DisplayWinnerGroup[]
  onSnapshot: (session: GameSession, draw: ReservedGameDraw | null) => void
  onWinner: (winner: ConfirmedWinner, session: GameSession) => void
  onError: (message: string) => void
}

type WheelDeceleration = { startAngle: number; endAngle: number; duration: number }

function drawFlower(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, rotation: number, scale: number, highlighted: boolean) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rotation)
  ctx.scale(scale, scale)
  if (highlighted) {
    const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 36)
    glow.addColorStop(0, 'rgba(255,236,163,.9)')
    glow.addColorStop(1, 'rgba(250,191,58,0)')
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(0, 0, 36, 0, Math.PI * 2)
    ctx.fill()
  }
  const petal = ctx.createRadialGradient(-3, -5, 2, 0, 0, size)
  petal.addColorStop(0, '#fff6bd')
  petal.addColorStop(0.55, '#f4c64c')
  petal.addColorStop(1, '#d99625')
  for (let index = 0; index < 5; index += 1) {
    ctx.save()
    ctx.rotate(index * (Math.PI * 2 / 5))
    ctx.beginPath()
    ctx.ellipse(0, -size * 0.63, size * 0.35, size * 0.59, 0, 0, Math.PI * 2)
    ctx.fillStyle = petal
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,246,204,.8)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.restore()
  }
  ctx.beginPath()
  ctx.arc(0, 0, size * 0.2, 0, Math.PI * 2)
  ctx.fillStyle = '#a85a1c'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(-size * 0.035, -size * 0.045, size * 0.13, 0, Math.PI * 2)
  ctx.fillStyle = '#ffe98b'
  ctx.fill()
  ctx.restore()
}

function shuffleItems<T>(items: T[]) {
  const shuffled = [...items]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]]
  }
  return shuffled
}

function drawJar(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.shadowColor = 'rgba(255,202,92,.28)'
  ctx.shadowBlur = 19
  ctx.beginPath()
  ctx.moveTo(-size * 0.32, -size * 0.36)
  ctx.lineTo(size * 0.32, -size * 0.36)
  ctx.lineTo(size * 0.25, size * 0.26)
  ctx.quadraticCurveTo(0, size * 0.43, -size * 0.25, size * 0.26)
  ctx.closePath()
  const glass = ctx.createLinearGradient(-size * 0.3, 0, size * 0.3, 0)
  glass.addColorStop(0, 'rgba(255,239,192,.12)')
  glass.addColorStop(0.5, 'rgba(255,245,213,.34)')
  glass.addColorStop(1, 'rgba(255,239,192,.1)')
  ctx.fillStyle = glass
  ctx.fill()
  ctx.strokeStyle = 'rgba(246,211,136,.86)'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.shadowBlur = 0
  ctx.fillStyle = '#e9c575'
  ctx.fillRect(-size * 0.36, -size * 0.43, size * 0.72, size * 0.1)
  ctx.beginPath()
  ctx.ellipse(0, -size * 0.3, size * 0.22, size * 0.08, 0, Math.PI, 0)
  ctx.strokeStyle = 'rgba(246,211,136,.75)'
  ctx.stroke()
  ctx.restore()
}

function truncateName(ctx: CanvasRenderingContext2D, name: string, maxWidth: number) {
  if (ctx.measureText(name).width <= maxWidth) return name
  let shortened = name
  while (shortened.length > 3 && ctx.measureText(`${shortened}…`).width > maxWidth) shortened = shortened.slice(0, -1)
  return `${shortened}…`
}

export function GameCanvas({ eventId, eventName, round, session, participants, winnerIds, roundWinnerCount, latestWinnerName, initialDraw, displaySettings, winnerGroups, onSnapshot, onWinner, onError }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sessionRef = useRef(session)
  const drawRef = useRef<ReservedGameDraw | null>(initialDraw)
  const participantsRef = useRef(participants)
  const winnersRef = useRef(new Set(winnerIds))
  const spritesRef = useRef<Sprite[]>([])
  const removedRef = useRef(new Set<string>())
  const wheelAngleRef = useRef(0)
  const spinElapsedRef = useRef(0)
  const decelerationRef = useRef<WheelDeceleration | null>(null)
  const captureSecondsRef = useRef(displaySettings.captureSeconds)
  const wheelSpeedRef = useRef(displaySettings.wheelSpeed)
  const spinSecondsRef = useRef(displaySettings.spinSeconds)
  const winnerDisplaySecondsRef = useRef(displaySettings.winnerDisplaySeconds)
  const phaseRef = useRef<'sweep' | 'capture'>('sweep')
  const phaseElapsedRef = useRef(0)
  const winnerPauseRemainingRef = useRef(0)
  const [celebratingWinner, setCelebratingWinner] = useState<ConfirmedWinner | null>(null)
  const captureOriginRef = useRef<{ x: number; y: number } | null>(null)
  const requestIdRef = useRef<string | null>(null)
  const reservePendingRef = useRef(false)
  const reserveAttemptsRef = useRef(0)
  const confirmPendingRef = useRef(false)
  const lastConfirmAttemptRef = useRef(0)
  const jarCountRef = useRef(roundWinnerCount)
  const latestWinnerNameRef = useRef(latestWinnerName)
  const onSnapshotRef = useRef(onSnapshot)
  const onWinnerRef = useRef(onWinner)
  const onErrorRef = useRef(onError)

  useEffect(() => { sessionRef.current = session }, [session])
  useEffect(() => { captureSecondsRef.current = displaySettings.captureSeconds }, [displaySettings.captureSeconds])
  useEffect(() => { wheelSpeedRef.current = displaySettings.wheelSpeed }, [displaySettings.wheelSpeed])
  useEffect(() => { spinSecondsRef.current = displaySettings.spinSeconds }, [displaySettings.spinSeconds])
  useEffect(() => { winnerDisplaySecondsRef.current = displaySettings.winnerDisplaySeconds }, [displaySettings.winnerDisplaySeconds])
  useEffect(() => {
    participantsRef.current = participants
    winnersRef.current = new Set(winnerIds)
  }, [participants, winnerIds])
  useEffect(() => { jarCountRef.current = roundWinnerCount }, [roundWinnerCount])
  useEffect(() => { latestWinnerNameRef.current = latestWinnerName }, [latestWinnerName])
  useEffect(() => { onSnapshotRef.current = onSnapshot }, [onSnapshot])
  useEffect(() => { onWinnerRef.current = onWinner }, [onWinner])
  useEffect(() => { onErrorRef.current = onError }, [onError])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return

    let width = 1
    let height = 1
    let pixelRatio = 1
    let animationFrame = 0
    let lastFrameAt = 0
    let disposed = false
    let reserveRetryTimer = 0

    const resize = () => {
      const bounds = canvas.getBoundingClientRect()
      width = Math.max(1, bounds.width)
      height = Math.max(1, bounds.height)
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * pixelRatio)
      canvas.height = Math.round(height * pixelRatio)
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)
    resize()

    const wheelLayout = () => ({
      centerX: width * 0.5,
      centerY: height * 0.56,
      radius: Math.min(width * 0.34, height * 0.35),
    })

    const ensureSprites = () => {
      const current = participantsRef.current.filter((participant) => participant.is_eligible && !winnersRef.current.has(participant.id) && !removedRef.current.has(participant.id))
      const byId = new Map(spritesRef.current.map((sprite) => [sprite.id, sprite]))
      const missingPeople = current.filter((participant) => !byId.has(participant.id))
      const missing = spritesRef.current.length === 0 ? shuffleItems(missingPeople) : missingPeople
      const newSprites = missing.map((participant, index) => {
        const slot = index + spritesRef.current.length
        const layout = wheelLayout()
        const slotAngle = (slot / Math.max(current.length, 1)) * Math.PI * 2 - Math.PI / 2
        return {
          id: participant.id,
          full_name: participant.full_name,
          department: participant.department,
          company: participant.company,
          x: layout.centerX + Math.cos(slotAngle) * layout.radius,
          y: layout.centerY + Math.sin(slotAngle) * layout.radius,
          slotAngle,
          rotation: (slot % 7) * 0.2,
          rotationSpeed: ((slot % 5) - 2) * 0.12,
          scale: Math.max(0.56, Math.min(1, 1.05 - current.length * 0.0006)),
        }
      })
      spritesRef.current = [...spritesRef.current.filter((sprite) => current.some((person) => person.id === sprite.id)), ...newSprites]
    }

    const ensureReservedSprite = (draw: ReservedGameDraw) => {
      if (spritesRef.current.some((sprite) => sprite.id === draw.participant_id)) return
      const layout = wheelLayout()
      const slotAngle = (spritesRef.current.length / Math.max(participantsRef.current.length, 1)) * Math.PI * 2 - Math.PI / 2
      spritesRef.current.push({
        id: draw.participant_id,
        full_name: draw.participant_name,
        department: draw.department,
        company: draw.company,
        x: layout.centerX + Math.cos(slotAngle) * layout.radius,
        y: layout.centerY + Math.sin(slotAngle) * layout.radius,
        slotAngle,
        rotation: 0, rotationSpeed: 0, scale: 1,
      })
    }

    const drawBackdrop = () => {
      context.clearRect(0, 0, width, height)
      const wash = context.createLinearGradient(0, 0, width, height)
      wash.addColorStop(0, 'rgba(255,226,167,.04)')
      wash.addColorStop(1, 'rgba(27,3,8,.12)')
      context.fillStyle = wash
      context.fillRect(0, 0, width, height)
      const { centerX, centerY, radius } = wheelLayout()
      context.beginPath()
      context.arc(centerX, centerY, radius + 28, 0, Math.PI * 2)
      context.strokeStyle = 'rgba(255,220,135,.14)'
      context.lineWidth = 1
      context.stroke()
      context.beginPath()
      context.arc(centerX, centerY, radius - 28, 0, Math.PI * 2)
      context.strokeStyle = 'rgba(255,220,135,.07)'
      context.stroke()
    }

    const drawCaptureTrail = (target: Sprite | undefined, progress: number) => {
      context.save()
      if (!target) {
        context.restore()
        return
      }
      const { centerX, centerY } = wheelLayout()
      const flowerOrigin = captureOriginRef.current ?? { x: target.x, y: target.y }
      const flowerPoint = { x: centerX, y: flowerOrigin.y }
      const contactProgress = 0.52
      const extension = Math.min(1, progress / contactProgress)
      const extractionProgress = Math.min(1, Math.max(0, (progress - contactProgress) / (1 - contactProgress)))
      const extractionEase = extractionProgress * extractionProgress * (3 - 2 * extractionProgress)
      const flowerDistance = progress < contactProgress ? 1 : 1 - extractionEase
      const endX = centerX + (flowerPoint.x - centerX) * flowerDistance
      const endY = centerY + (flowerPoint.y - centerY) * flowerDistance
      const tipX = centerX + (flowerPoint.x - centerX) * (progress < contactProgress ? extension : flowerDistance)
      const tipY = centerY + (flowerPoint.y - centerY) * (progress < contactProgress ? extension : flowerDistance)
      target.x = endX
      target.y = endY

      context.beginPath()
      context.moveTo(centerX, centerY)
      context.quadraticCurveTo(
        centerX + (tipX - centerX) * 0.5,
        centerY + (tipY - centerY) * 0.5,
        tipX,
        tipY,
      )
      context.shadowColor = '#ffda72'
      context.shadowBlur = 18
      context.strokeStyle = 'rgba(255,216,102,.96)'
      context.lineWidth = 5
      context.stroke()
      context.shadowBlur = 0
      context.strokeStyle = 'rgba(255,252,220,.86)'
      context.lineWidth = 1.5
      context.stroke()
      const arrowAngle = Math.atan2(tipY - centerY, tipX - centerX)
      context.beginPath()
      context.moveTo(tipX, tipY)
      context.lineTo(tipX - 15 * Math.cos(arrowAngle - 0.42), tipY - 15 * Math.sin(arrowAngle - 0.42))
      context.lineTo(tipX - 15 * Math.cos(arrowAngle + 0.42), tipY - 15 * Math.sin(arrowAngle + 0.42))
      context.closePath()
      context.fillStyle = '#fff0b5'
      context.shadowColor = '#ffd45d'
      context.shadowBlur = 12
      context.fill()
      const ringSize = 18 + Math.sin(progress * Math.PI * 5) * 3
      context.beginPath()
      context.ellipse(endX, endY, ringSize, ringSize * 0.55, progress * 4, 0, Math.PI * 2)
      context.strokeStyle = 'rgba(255,235,155,.95)'
      context.lineWidth = 2.5
      context.stroke()
      context.restore()
    }

    const beginWheelStop = () => {
      if (decelerationRef.current) return
      const startAngle = wheelAngleRef.current
      const turn = Math.PI * 2
      const desiredPhase = Math.random() * turn
      const currentPhase = ((startAngle % turn) + turn) % turn
      const extraRotation = ((desiredPhase - currentPhase + turn) % turn) + turn
      decelerationRef.current = {
        startAngle,
        endAngle: startAngle + extraRotation,
        duration: Math.max(0.65, captureSecondsRef.current * 0.72),
      }
      phaseElapsedRef.current = 0
    }

    const getFlowerAtPointer = () => {
      const pointerAngle = -Math.PI / 2
      return spritesRef.current.reduce<Sprite | null>((closest, sprite) => {
        if (!closest) return sprite
        const spriteAngle = sprite.slotAngle + wheelAngleRef.current
        const closestAngle = closest.slotAngle + wheelAngleRef.current
        const spriteDistance = Math.abs(Math.atan2(Math.sin(spriteAngle - pointerAngle), Math.cos(spriteAngle - pointerAngle)))
        const closestDistance = Math.abs(Math.atan2(Math.sin(closestAngle - pointerAngle), Math.cos(closestAngle - pointerAngle)))
        return spriteDistance < closestDistance ? sprite : closest
      }, null)
    }

    const drawFrame = (timestamp: number) => {
      if (disposed) return
      const delta = lastFrameAt ? Math.min((timestamp - lastFrameAt) / 1000, 0.05) : 0
      lastFrameAt = timestamp
      const liveSession = sessionRef.current
      const moving = liveSession.status === 'running' || liveSession.status === 'capturing'
      ensureSprites()
      drawBackdrop()

      if (winnerPauseRemainingRef.current > 0 && (moving || ['round_completed', 'completed'].includes(liveSession.status))) {
        winnerPauseRemainingRef.current = Math.max(0, winnerPauseRemainingRef.current - delta)
        if (winnerPauseRemainingRef.current === 0) setCelebratingWinner(null)
      } else if (moving && drawRef.current) {
        phaseElapsedRef.current += delta
      } else if (moving) {
        const deceleration = decelerationRef.current
        if (deceleration) {
          phaseElapsedRef.current += delta
          const t = Math.min(1, phaseElapsedRef.current / deceleration.duration)
          const eased = 1 - (1 - t) * (1 - t)
          wheelAngleRef.current = deceleration.startAngle + (deceleration.endAngle - deceleration.startAngle) * eased
          if (t >= 1 && !requestIdRef.current && !reservePendingRef.current) {
            wheelAngleRef.current = deceleration.endAngle
            decelerationRef.current = null
            phaseElapsedRef.current = 0
            const landedFlower = getFlowerAtPointer()
            if (landedFlower) {
              requestIdRef.current = crypto.randomUUID()
              void reserveTarget(landedFlower.id)
            }
          }
        } else if (!requestIdRef.current && !reservePendingRef.current) {
          wheelAngleRef.current += (wheelSpeedRef.current * Math.PI / 180) * delta
          spinElapsedRef.current += delta
          if (spinElapsedRef.current >= spinSecondsRef.current && spritesRef.current.length > 0) beginWheelStop()
        }
      }

      const { centerX, centerY, radius } = wheelLayout()
      for (const sprite of spritesRef.current) {
        if (!moving || (drawRef.current?.participant_id === sprite.id && phaseRef.current === 'capture' && decelerationRef.current && phaseElapsedRef.current >= decelerationRef.current.duration)) continue
        const angle = sprite.slotAngle + wheelAngleRef.current
        sprite.x = centerX + Math.cos(angle) * radius
        sprite.y = centerY + Math.sin(angle) * radius
        if (moving) sprite.rotation += sprite.rotationSpeed * delta
      }

      const target = drawRef.current ? spritesRef.current.find((sprite) => sprite.id === drawRef.current?.participant_id) : undefined
      let arrowProgress: number | null = null
      if (drawRef.current && target && phaseRef.current === 'capture' && moving) {
        if (!captureOriginRef.current) captureOriginRef.current = { x: target.x, y: target.y }
        phaseElapsedRef.current += delta
        arrowProgress = Math.min(1, Math.max(0, phaseElapsedRef.current / captureSecondsRef.current))
        if (phaseElapsedRef.current >= captureSecondsRef.current && !confirmPendingRef.current && timestamp - lastConfirmAttemptRef.current > 1200) {
          lastConfirmAttemptRef.current = timestamp
          void confirmTarget(drawRef.current.draw_id)
        }
      }

      const targetId = drawRef.current?.participant_id
      const nameSize = spritesRef.current.length > 160 ? 9 : spritesRef.current.length > 80 ? 10 : 12
      drawJar(context, centerX, centerY, Math.min(92, Math.max(62, height * 0.1)))
      if (target && arrowProgress !== null) drawCaptureTrail(target, arrowProgress)
      for (const sprite of spritesRef.current) {
        const isTarget = sprite.id === targetId
        const size = 16 * sprite.scale
        drawFlower(context, sprite.x, sprite.y, size, sprite.rotation, sprite.scale, isTarget)
        context.font = `${isTarget ? 700 : 500} ${nameSize}px 'DM Sans', sans-serif`
        context.textAlign = 'center'
        context.textBaseline = 'top'
        context.fillStyle = isTarget ? '#fff0be' : 'rgba(255,249,231,.88)'
        context.shadowColor = 'rgba(34,3,8,.95)'
        context.shadowBlur = 4
        const label = truncateName(context, sprite.full_name, Math.max(74, Math.min(140, width / 9)))
        context.fillText(label, sprite.x, sprite.y + 19 * sprite.scale)
        context.shadowBlur = 0
      }

      context.font = '700 8px "DM Sans", sans-serif'
      context.textAlign = 'center'
      context.fillStyle = 'rgba(255,230,181,.8)'
      context.fillText(`${jarCountRef.current} TRÚNG`, centerX, centerY + 62)
      if (latestWinnerNameRef.current) {
        context.font = '600 20px "DM Sans", sans-serif'
        context.fillStyle = 'rgba(255,244,215,.72)'
        context.fillText(truncateName(context, latestWinnerNameRef.current, 120), centerX, centerY + 75)
      }

      animationFrame = window.requestAnimationFrame(drawFrame)
    }

    const reserveTarget = async (participantId: string) => {
      if (reservePendingRef.current || !requestIdRef.current) return
      if (sessionRef.current.status !== 'running') return
      reservePendingRef.current = true
      reserveAttemptsRef.current += 1
      const requestId = requestIdRef.current
      try {
        const reserved = await reserveGameDraw(eventId, requestId, participantId)
        if (disposed) return
        drawRef.current = reserved
        ensureReservedSprite(reserved)
        phaseRef.current = 'capture'
        phaseElapsedRef.current = 0
        decelerationRef.current = null
        captureOriginRef.current = null
        requestIdRef.current = null
        reservePendingRef.current = false
        reserveAttemptsRef.current = 0
        const nextSession = await getGameSession(eventId)
        if (nextSession) {
          sessionRef.current = nextSession
          onSnapshotRef.current(nextSession, reserved)
        }
      } catch (error) {
        if (disposed) return
        const message = error instanceof Error ? error.message : ''
        if (reserveAttemptsRef.current < 3 && sessionRef.current.status === 'running') {
          reservePendingRef.current = false
          reserveRetryTimer = window.setTimeout(() => { void reserveTarget(participantId) }, 1400)
          return
        }
        reservePendingRef.current = false
        requestIdRef.current = null
        const nextSession = await pauseGameSession(eventId).catch(() => null)
        if (nextSession) {
          sessionRef.current = nextSession
          const pendingDraw = nextSession.current_draw_id ? await getReservedGameDraw(eventId).catch(() => null) : null
          if (pendingDraw) {
            drawRef.current = pendingDraw
            ensureReservedSprite(pendingDraw)
            phaseElapsedRef.current = 0
            phaseRef.current = 'capture'
          }
          onSnapshotRef.current(nextSession, pendingDraw)
        }
        onErrorRef.current(message.includes('NOT_ENOUGH_ELIGIBLE_PARTICIPANTS') || message.includes('NO_ELIGIBLE_PARTICIPANTS')
          ? 'Không còn đủ người hợp lệ để hoàn tất giải. Trò chơi đã tạm dừng.'
          : 'Không thể lấy mục tiêu từ máy chủ. Trò chơi đã tạm dừng để giữ an toàn kết quả.')
      }
    }

    const confirmTarget = async (drawId: string) => {
      if (confirmPendingRef.current || !drawRef.current || drawRef.current.draw_id !== drawId) return
      if (sessionRef.current.status === 'paused') return
      confirmPendingRef.current = true
      try {
        const confirmation = await confirmGameDrawForSession(eventId, drawId)
        if (disposed) return
        removedRef.current.add(confirmation.winner.participant_id)
        winnersRef.current.add(confirmation.winner.participant_id)
        jarCountRef.current = confirmation.winner.round_winner_total
        latestWinnerNameRef.current = confirmation.winner.participant_name
        drawRef.current = null
        captureOriginRef.current = null
        phaseRef.current = 'sweep'
        phaseElapsedRef.current = 0
        spinElapsedRef.current = 0
        decelerationRef.current = null
        const winnerDisplaySeconds = winnerDisplaySecondsRef.current
        winnerPauseRemainingRef.current = winnerDisplaySeconds
        setCelebratingWinner(winnerDisplaySeconds > 0 ? confirmation.winner : null)
        sessionRef.current = confirmation.session
        onSnapshotRef.current(confirmation.session, null)
        onWinnerRef.current(confirmation.winner, confirmation.session)
      } catch (error) {
        if (disposed) return
        const current = await getGameSession(eventId).catch(() => null)
        if (current) {
          sessionRef.current = current
          onSnapshotRef.current(current, drawRef.current)
        }
        if (current?.status === 'paused') {
          onErrorRef.current('Đã tạm dừng; mục tiêu vẫn được giữ. Tiếp tục để hoàn tất cùng lượt bắt.')
        } else {
          onErrorRef.current('Chưa xác nhận được kết quả. Mục tiêu vẫn được giữ để thử lại an toàn.')
        }
      } finally {
        confirmPendingRef.current = false
      }
    }

    const initialTarget = initialDraw
    if (initialTarget) {
      ensureReservedSprite(initialTarget)
      drawRef.current = initialTarget
      phaseRef.current = 'capture'
      phaseElapsedRef.current = 0
    }
    animationFrame = window.requestAnimationFrame(drawFrame)
    return () => {
      disposed = true
      window.cancelAnimationFrame(animationFrame)
      window.clearTimeout(reserveRetryTimer)
      resizeObserver.disconnect()
    }
  }, [eventId, round.id])

  useEffect(() => {
    if (!initialDraw) {
      if (session.current_draw_id === null) {
        drawRef.current = null
        requestIdRef.current = null
        reservePendingRef.current = false
        phaseRef.current = 'sweep'
        winnerPauseRemainingRef.current = 0
        setCelebratingWinner(null)
        phaseElapsedRef.current = 0
      }
      return
    }
    if (drawRef.current?.draw_id === initialDraw.draw_id) return
    drawRef.current = initialDraw
    phaseRef.current = 'capture'
    phaseElapsedRef.current = 0
    decelerationRef.current = null
    captureOriginRef.current = null
  }, [initialDraw?.draw_id, session.current_draw_id])

  const sessionLabel = session.status === 'paused'
    ? 'ĐANG TẠM DỪNG'
    : session.status === 'capturing'
      ? 'ĐANG BẮT HOA'
      : 'ĐANG DIỄN RA'

  return (
    <section className="game-stage" aria-label={`Sân khấu ${eventName}`}>
      <canvas className="game-canvas" ref={canvasRef} aria-label={`Hoa mai của người tham gia sự kiện ${eventName}`} />
      <div className="game-stage-hud" style={{ top: `${Math.max(112, Math.min(150, displaySettings.logoSize) + 24)}px` }}>
        <div className="game-stage-prize"><small>QUAY LẦN {round.round_number}</small><strong>{round.prize_name}</strong><span>{roundWinnerCount} / {round.winner_count} người trúng</span></div>
        <div className={`game-stage-status${session.status === 'paused' ? ' is-paused' : ''}`}><i />{sessionLabel}</div>
      </div>
      <DisplayLogoRow settings={displaySettings} />
      <DisplaySidePanel winnerGroups={winnerGroups} visible={displaySettings.showWinnerList} />
      {celebratingWinner && <div className="game-winner-reveal" role="status"><span>✿</span><small>CHÚC MỪNG</small><strong>{celebratingWinner.participant_name}</strong><p>Đã trúng {celebratingWinner.prize_name}</p></div>}
      {session.status === 'paused' && <div className="game-paused-overlay"><span>Ⅱ</span><strong>Trò chơi đang tạm dừng</strong><small>Admin có thể tiếp tục mà vẫn giữ nguyên lượt bắt.</small></div>}
    </section>
  )
}
