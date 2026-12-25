import { useEffect, useState, useRef } from 'react'
import TrackPlayer, { State, Event } from 'react-native-track-player'

/** Get current playback state and subsequent updatates  */
export const usePlaybackState = () => {
  const [state, setState] = useState(State.None)

  useEffect(() => {
    async function setPlayerState() {
      const playerState = await TrackPlayer.getState()
      setState(playerState)
    }

    void setPlayerState()

    const sub = TrackPlayer.addEventListener(Event.PlaybackState, (data) => {
      setState(data.state as State)
    })

    return () => {
      sub.remove()
    }
  }, [])

  return state
}

/**
 * Attaches a handler to the given TrackPlayer events and performs cleanup on unmount
 * @param events - TrackPlayer events to subscribe to
 * @param handler - callback invoked when the event fires
 */
// export const useTrackPlayerEvents = (events, handler) => {
//   const savedHandler = useRef()

//   useEffect(() => {
//     savedHandler.current = handler
//   }, [handler])

//   useEffect(() => {
//     if (__DEV__) {
//       const allowedTypes = Object.values(Event)
//       const invalidTypes = events.filter(type => !allowedTypes.includes(type))
//       if (invalidTypes.length) {
//         console.warn(
//           'One or more of the events provided to useTrackPlayerEvents is ' +
//             `not a valid TrackPlayer event: ${invalidTypes.join("', '")}. ` +
//             'A list of available events can be found at ' +
//             'https://react-native-kit.github.io/react-native-track-player/documentation/#events',
//         )
//       }
//     }

//     const subs = events.map(event =>
//       TrackPlayer.addEventListener(event, payload => savedHandler.current({ ...payload, type: event })),
//     )

//     return () => subs.forEach(sub => sub.remove())
//   }, [events])
// }

const pollTrackPlayerStates = [State.Playing, State.Buffering] as const
/**
 * Poll for track progress for the given interval (in miliseconds)
 * @param updateInterval - ms interval
 */
export function useProgress(updateInterval: number) {
  const [state, setState] = useState({ position: 0, duration: 0, buffered: 0 })
  const playerState = usePlaybackState()
  const stateRef = useRef(state)
  const isUnmountedRef = useRef(true)
  useEffect(() => {
    isUnmountedRef.current = false
    return () => {
      isUnmountedRef.current = true
    }
  }, [])

  const getProgress = async () => {
    const [position, duration, buffered] = await Promise.all([
      TrackPlayer.getPosition(),
      TrackPlayer.getDuration(),
      TrackPlayer.getBufferedPosition(),
    ])
    // After the asynchronous code is executed, if the component has been uninstalled, do not update the status
    if (isUnmountedRef.current) return

    if (
      position === stateRef.current.position &&
      duration === stateRef.current.duration &&
      buffered === stateRef.current.buffered
    )
      return

    const state = { position, duration, buffered }
    stateRef.current = state
    setState(state)
  }

  useEffect(() => {
    // @ts-expect-error
    if (!pollTrackPlayerStates.includes(playerState)) return

    void getProgress()

    const poll = setInterval(getProgress, updateInterval || 1000)
    return () => {
      clearInterval(poll)
    }
  }, [playerState, updateInterval])

  return state
}

export function useBufferProgress() {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    let isUnmounted = false
    // 初始查询返回前可能已收到更新的播放状态。
    let receivedState = false
    let duration = 0
    let lastBuffered = 0
    let interval: ReturnType<typeof setInterval> | null = null

    const clearItv = () => {
      if (interval === null) return
      clearInterval(interval)
      interval = null
    }
    const updateBuffer = async () => {
      if (isUnmounted) return
      const currentInterval = interval
      const [buffered, total] = await Promise.all([
        TrackPlayer.getBufferedPosition(),
        duration || TrackPlayer.getDuration(),
      ])
      if (isUnmounted) return
      if (currentInterval !== interval) return
      duration = total
      lastBuffered = buffered
      if (buffered > 0 && buffered >= duration) clearItv()
      setProgress(duration ? buffered / duration : 0)
    }

    const sub = TrackPlayer.addEventListener(Event.PlaybackState, (data) => {
      receivedState = true
      switch (data.state) {
        case State.None:
        case State.Stopped:
        case State.Paused:
        case State.Ready:
          clearItv()
          if (data.state === State.None) setProgress(0)
          break
        case State.Playing:
          if (duration === 0 || lastBuffered < duration) {
            if (interval === null) interval = setInterval(updateBuffer, 1000)
            void updateBuffer()
          }
          break
        case State.Buffering:
          clearItv()
          duration = 0
          interval = setInterval(updateBuffer, 1000)
          void updateBuffer()
          break
      }
    })

    void updateBuffer()
    void TrackPlayer.getState().then((state) => {
      if (isUnmounted) return
      if (receivedState) return
      if (state === State.Buffering) {
        clearItv()
        interval = setInterval(updateBuffer, 1000)
      }
    })
    return () => {
      isUnmounted = true
      sub.remove()
      clearItv()
    }
  }, [])

  return progress
}
