package com.kitbag.corenative

import com.kitbag.corenative.transport.MetronomeEngine
import com.kitbag.corenative.transport.TransportCommand

internal object EngineMetronome : MetronomeEngine {
  override fun execute(command: TransportCommand): Boolean =
    when (command) {
      TransportCommand.Start, TransportCommand.Resume -> EngineTransport.start()
      TransportCommand.Pause -> {
        EngineTransport.pause()
        true
      }
      TransportCommand.Stop -> {
        EngineTransport.stop()
        true
      }
      is TransportCommand.SetTempo -> {
        EngineTransport.setTempo(command.bpm)
        true
      }
    }
}
