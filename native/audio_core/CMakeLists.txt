cmake_minimum_required(VERSION 3.22)
project(kitbag_core LANGUAGES C CXX)

# The render loop is split across translation units, so the per-sample helpers
# it calls only inline under LTO. Default to Release for the same reason.
if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
  set(CMAKE_BUILD_TYPE Release CACHE STRING "" FORCE)
endif()

include(CheckIPOSupported)
check_ipo_supported(RESULT KITBAG_IPO_SUPPORTED OUTPUT KITBAG_IPO_ERROR)
if(NOT KITBAG_IPO_SUPPORTED)
  message(STATUS "kitbag: LTO unavailable, render helpers stay out of line: ${KITBAG_IPO_ERROR}")
endif()

# A toolchain that targets FMA would otherwise fuse a*b+c wherever it likes, so
# the same source rounds differently per compiler default (#165).
add_compile_options(-ffp-contract=off)

# clang-tidy needs this; scripts/lint.sh skips its entire static-analysis half
# without it, and used to do so while still exiting 0.
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

set(CMAKE_C_STANDARD 11)
# C++20: std::numbers in the DSP, designated initialisers in the tools.
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)

option(KITBAG_TSAN "Build everything under ThreadSanitizer" OFF)
if(KITBAG_TSAN)
  add_compile_options(-fsanitize=thread -g)
  add_link_options(-fsanitize=thread)
endif()

set(KITBAG_CORE_SOURCES
  src/api/api.cpp
  src/api/api_analysis.cpp
  src/api/api_constant_tempo.cpp
  src/api/api_grid_click.cpp
  src/api/api_media.cpp
  src/api/api_metronome.cpp
  src/api/api_metronome_slot.cpp
  src/api/api_mixdown.cpp
  src/api/api_rig_click.cpp
  src/api/api_song_start.cpp
  src/api/api_tuning.cpp
  src/analysis/beat_grid_fit.cpp
  src/analysis/beat_tracker.cpp
  src/analysis/constant_tempo.cpp
  src/analysis/bar_one.cpp
  src/analysis/downbeat.cpp
  src/analysis/meter.cpp
  src/analysis/onset_envelope.cpp
  src/analysis/song_analysis.cpp
  src/analysis/wav_declared_length.cpp
  src/media/audio_source.cpp
  src/media/decoder.cpp
  src/media/file_audio_reader.cpp
  src/media/miniaudio_decoder.cpp
  src/media/resampling_source_reader.cpp
  src/dsp/fft.cpp
  src/metronome/click_voices.cpp
  src/metronome/grid_bars.cpp
  src/metronome/grid_click.cpp
  src/metronome/metronome.cpp
  src/metronome/metronome_count_in.cpp
  src/metronome/metronome_grid.cpp
  src/metronome/metronome_grid_anchor.cpp
  src/metronome/metronome_pattern.cpp
  src/metronome/metronome_render.cpp
  src/metronome/metronome_trainer_mirrors.cpp
  src/metronome/metronome_transport.cpp
  src/metronome/rig_click.cpp
  src/metronome/tempo_ramp.cpp
  src/media/miniaudio_impl.c
  src/media/streaming_track.cpp
  src/media/looping_source_reader.cpp
  src/mixer/key_bus.cpp
  src/mixer/mixer.cpp
  src/mixer/mixer_keys.cpp
  src/mixer/mixer_render.cpp
  src/mixer/mixer_stretch.cpp
  src/mixer/mixer_prime.cpp
  src/mixer/mixer_handover.cpp
  src/mixer/mixer_play_at.cpp
  src/mixer/mixer_snapshot.cpp
  src/mixdown/mixdown_job.cpp
  src/mixdown/wav_writer.cpp
  src/player/player.cpp
  src/player/player_render.cpp
  src/stretch/time_stretch.cpp
  src/tuner/note_smoother.cpp
  src/tuner/pitch_detector.cpp
  src/tuner/tuner.cpp
  src/tuner/tuner_tuning.cpp
  src/tuner/tuning_mode.cpp
  src/tuner/tuning_mode_track.cpp
  src/tuner/tuning_rules.cpp
  src/tuner/wrong_string_hint.cpp
  src/analysis/waveform_peaks.cpp
  src/api/api_click_sound.cpp
  src/media/mono_file_stream.cpp
  src/media/part_file.cpp
  src/metronome/click_sound_prepare.cpp
  src/metronome/sample_voices.cpp
  src/engine_device.cpp
  src/tone/api_tone.cpp
  src/tone/tone.cpp
  src/tone/tone_voice.cpp
  src/tone/tone_pad.cpp
  src/tone/tone_source.cpp
  src/tone/sample_bank.cpp
  src/tone/sample_player.cpp
)
# engine.cpp stays out of the object library so a tool can rebuild just the
# engine with a different frame tick (retire_race_relaxed_tick).
function(kitbag_core_flags target)
  target_include_directories(${target} PUBLIC include PRIVATE src third_party)
  # -Werror=switch and nothing else: the exhaustive switch over CommandType
  # (metronome.cpp) is load-bearing — a new command must not compile to a silent drop.
  target_compile_options(${target} PRIVATE -Wall -Wextra -Werror=switch)
  set_target_properties(${target} PROPERTIES
    C_VISIBILITY_PRESET hidden
    CXX_VISIBILITY_PRESET hidden
    INTERPROCEDURAL_OPTIMIZATION_RELEASE ${KITBAG_IPO_SUPPORTED}
    INTERPROCEDURAL_OPTIMIZATION_RELWITHDEBINFO ${KITBAG_IPO_SUPPORTED})
endfunction()

add_library(kitbag_core_objects OBJECT ${KITBAG_CORE_SOURCES})
kitbag_core_flags(kitbag_core_objects)
add_library(kitbag_core SHARED src/engine.cpp)
kitbag_core_flags(kitbag_core)
target_link_libraries(kitbag_core PRIVATE kitbag_core_objects)

if(ANDROID)
  target_link_libraries(kitbag_core PRIVATE log OpenSLES)
else()
  find_package(Threads REQUIRED)
  target_link_libraries(kitbag_core PRIVATE Threads::Threads ${CMAKE_DL_LIBS} m)
endif()

# Vendored QM-DSP downbeat/beat tracker (GPL-2.0-or-later, third_party/qm-dsp).
# Built as its own static lib so its upstream sources never inherit our
# -Wall/-Werror. Linked into kitbag_core below for downbeat labelling (D2 #13).
add_library(qm_dsp STATIC
  third_party/qm-dsp/dsp/tempotracking/DownBeat.cpp
  third_party/qm-dsp/dsp/tempotracking/TempoTrackV2.cpp
  third_party/qm-dsp/dsp/rateconversion/Decimator.cpp
  third_party/qm-dsp/dsp/transforms/FFT.cpp
  third_party/qm-dsp/maths/MathUtilities.cpp
  third_party/qm-dsp/maths/KLDivergence.cpp
  third_party/qm-dsp/ext/kissfft/kiss_fft.c
  third_party/qm-dsp/ext/kissfft/tools/kiss_fftr.c
)
# Root resolves "dsp/..."/"maths/..."; kissfft dirs resolve its local includes.
# kiss_fft_scalar=double: FFT.cpp casts double buffers into kiss_fft_cpx; the
# default float scalar mismatches the struct layout and corrupts FFT data (not
# mere precision loss) — matches upstream build/general/Makefile.inc.
target_include_directories(qm_dsp SYSTEM PUBLIC
  third_party/qm-dsp
  third_party/qm-dsp/ext/kissfft
  third_party/qm-dsp/ext/kissfft/tools)
target_compile_definitions(qm_dsp PUBLIC kiss_fft_scalar=double)

# song_analysis.cpp's downbeat labelling calls DownBeat; kissfft's include roots
# come transitively from qm_dsp's PUBLIC dirs.
target_link_libraries(kitbag_core_objects PRIVATE qm_dsp)
target_link_libraries(kitbag_core PRIVATE qm_dsp)

add_library(signalsmith_stretch INTERFACE)
target_include_directories(signalsmith_stretch SYSTEM INTERFACE
  third_party/signalsmith/stretch
  third_party/signalsmith/linear)
target_link_libraries(kitbag_core_objects PRIVATE signalsmith_stretch)
target_link_libraries(kitbag_core PRIVATE signalsmith_stretch)
# The vendor warns -O0 runs up to 10x slower; AGP debug builds are Debug.
set_source_files_properties(src/stretch/time_stretch.cpp
  PROPERTIES COMPILE_OPTIONS "$<$<CONFIG:Debug>:-O2>")

option(KITBAG_BUILD_TOOLS "Build native test tools" OFF)
if(KITBAG_BUILD_TOOLS)
  # Compiles kb_engine_render into the library and reveals its header
  # declaration; PUBLIC so a tool that links kitbag_core (abi/stream_verify)
  # sees it too. Absent from a production build, so no PCM crosses the shipped
  # ABI (SPEC.md §4.1) — the render pull is a verify-only symbol by construction.
  target_compile_definitions(kitbag_core PUBLIC KITBAG_BUILD_TOOLS)
  target_compile_definitions(kitbag_core_objects PUBLIC KITBAG_BUILD_TOOLS)

  set(KITBAG_METRONOME_SOURCES
    src/metronome/click_voices.cpp
    src/metronome/grid_bars.cpp
    src/metronome/grid_click.cpp
    src/metronome/metronome.cpp
    src/metronome/metronome_count_in.cpp
    src/metronome/metronome_grid.cpp
    src/metronome/metronome_grid_anchor.cpp
    src/metronome/metronome_pattern.cpp
    src/metronome/metronome_render.cpp
    src/metronome/metronome_trainer_mirrors.cpp
    src/metronome/metronome_transport.cpp
    src/metronome/rig_click.cpp
    src/metronome/sample_voices.cpp
    src/metronome/tempo_ramp.cpp)

  add_executable(metronome_verify
    tools/metronome/metronome_verify.cpp
    tools/metronome/metronome_test_basic.cpp
    tools/metronome/metronome_test_signature.cpp
    tools/metronome/metronome_test_grid.cpp
    tools/metronome/metronome_test_grid_bars.cpp
    tools/metronome/metronome_test_grid_grouping.cpp
    tools/metronome/metronome_test_grid_rate_switch.cpp
    tools/metronome/metronome_test_latency.cpp
    tools/metronome/metronome_test_latency_free.cpp
    tools/metronome/metronome_test_startat.cpp
    tools/metronome/metronome_test_anchor.cpp
    tools/metronome/metronome_test_poly.cpp
    tools/metronome/metronome_test_poly_ratio.cpp
    tools/metronome/metronome_test_poly_ratio_live.cpp
    tools/metronome/metronome_test_poly_transport.cpp
    tools/metronome/metronome_test_poly_phase.cpp
    tools/metronome/metronome_test_sound.cpp
    tools/metronome/metronome_test_custom_sound.cpp
    tools/metronome/metronome_test_custom_sound_cut.cpp
    tools/metronome/metronome_test_custom_sound_song.cpp
    tools/metronome/metronome_test_tick.cpp
    tools/metronome/metronome_test_subdivision_accents.cpp
    tools/metronome/metronome_test_rig_click.cpp
    tools/metronome/metronome_test_rig_click_sound.cpp
    tools/metronome/metronome_test_rig_click_isolation.cpp
    tools/metronome/metronome_test_count_in.cpp
    tools/metronome/metronome_test_count_in_long.cpp
    tools/metronome/metronome_test_count_in_at.cpp
    tools/metronome/metronome_test_ramp.cpp
    tools/metronome/metronome_test_ramp_live.cpp
    tools/metronome/metronome_test_ramp_subdivision.cpp
    tools/metronome/metronome_test_trainer_status.cpp
    tools/metronome/metronome_test_ramp_status.cpp
    tools/metronome/metronome_test_follow.cpp
    tools/metronome/metronome_test_follow_rate.cpp
    tools/metronome/metronome_test_bar_phase.cpp
    tools/metronome/metronome_test_grid_offset.cpp
    tools/metronome/metronome_test_grid_offset_model.cpp
    tools/metronome/metronome_test_grid_offset_steps.cpp
    tools/metronome/metronome_test_grid_anchor.cpp
    tools/metronome/metronome_test_grid_downbeats.cpp
    tools/rt/rt_publisher_verify.cpp
    tools/rt/stall_detector_test.cpp
    tools/rt/suspended_clock_test.cpp
    ${KITBAG_METRONOME_SOURCES})
  target_include_directories(metronome_verify PRIVATE src include tools tools/metronome tools/rt)
  # metronome.cpp is compiled again here, outside kitbag_core's options.
  target_compile_options(metronome_verify PRIVATE -Werror=switch)
  target_link_libraries(metronome_verify PRIVATE m)

  # Links the shared library rather than the sources: the point is to prove the
  # exported C ABI, not the C++ behind it. tools/media supplies the WAV writer
  # the mixer load test writes its fixture with.
  add_executable(abi_verify tools/abi_verify.cpp tools/abi_test_metronome.cpp
                            tools/abi_test_grid_long.cpp tools/abi_verify_tuner.cpp
                            tools/abi_test_engine_hold.cpp
                            tools/abi_test_poly.cpp tools/abi_test_subdivision_accents.cpp
                            tools/abi_test_grid_click.cpp
                            tools/abi_test_rig_click.cpp
                            tools/abi_test_engine_clock.cpp
                            tools/abi_test_boottime.cpp
                            tools/abi_test_external_lock.cpp
                            tools/abi_test_reanchor_nudge.cpp
                            tools/abi_test_grid_anchor.cpp
                            tools/abi_test_grid_downbeats.cpp
                            tools/abi_test_metronome_slots.cpp
                            tools/abi_test_mixer_rate.cpp
                            tools/abi_test_refused_start.cpp
                            tools/abi_test_cancel_epoch.cpp)
  target_include_directories(abi_verify PRIVATE src tools tools/media)
  target_link_libraries(abi_verify PRIVATE kitbag_core Threads::Threads)

  add_executable(engine_stress_verify
    tools/engine_stress_verify.cpp
    tools/engine_stress_test.cpp
    src/engine.cpp)
  kitbag_core_flags(engine_stress_verify)
  target_include_directories(engine_stress_verify PRIVATE tools)
  target_link_libraries(engine_stress_verify PRIVATE kitbag_core_objects
    qm_dsp signalsmith_stretch Threads::Threads ${CMAKE_DL_LIBS} m)

  # A6 (#11): streams a real WAV end to end through the C ABI (kb_player_load ->
  # kb_engine_render), so playback crosses the interface the app will, not the
  # C++ behind it. Links the shared library, like abi_verify; writes its fixtures.
  add_executable(stream_verify tools/media/stream_verify.cpp)
  target_include_directories(stream_verify PRIVATE src tools/media)
  target_link_libraries(stream_verify PRIVATE kitbag_core)

  add_executable(stem_sync_verify tools/stem_sync_verify.cpp
                                  tools/stem_sync_rate_support.cpp
                                  tools/stem_sync_test_rate.cpp
                                  tools/stem_sync_test_lock.cpp
                                  tools/stem_sync_test_reanchor.cpp
                                  tools/stem_sync_test_bars.cpp
                                  tools/stem_sync_test_count_in.cpp
                                  tools/stem_sync_test_count_in_silent.cpp
                                  tools/stem_sync_count_in_support.cpp
                                  tools/stem_sync_test_grouping.cpp
                                  tools/stem_sync_test_full_song.cpp
                                  src/stretch/time_stretch.cpp)
  target_include_directories(stem_sync_verify PRIVATE src tools tools/media)
  target_link_libraries(stem_sync_verify PRIVATE kitbag_core signalsmith_stretch)

  # Links the sources: TrackBeats and SidecarPath are internal, not exported.
  add_executable(beat_tracker_verify tools/analysis/beat_tracker_verify.cpp
    tools/analysis/beat_tracker_test_constant_tempo.cpp
    tools/analysis/beat_tracker_test_constant_tempo_errors.cpp
    tools/analysis/beat_tracker_test_constant_tempo_golden.cpp
    src/api/api_constant_tempo.cpp src/analysis/constant_tempo.cpp
    src/analysis/beat_grid_fit.cpp src/analysis/beat_tracker.cpp
    src/dsp/fft.cpp)
  target_include_directories(beat_tracker_verify PRIVATE src include tools)
  target_link_libraries(beat_tracker_verify PRIVATE m)

  # Links the sources: Mixer is internal, not exported through the C ABI. Each
  # track streams through an AudioSource, so the mixer tool links it and Threads.
  find_package(Threads REQUIRED)
  # A4 loads tracks from real files (kb_mixer_load_track), so the tool writes a
  # temp WAV and links the miniaudio-backed file adapter. Resampling on load also
  # pulls miniaudio in (ma_data_converter).
  add_executable(mixer_verify
    tools/mixer/mixer_verify.cpp
    tools/mixer/mixer_test_transport.cpp
    tools/mixer/mixer_test_mix.cpp
    tools/mixer/mixer_test_source.cpp
    tools/mixer/mixer_test_resample.cpp
    tools/mixer/mixer_test_publish.cpp
    tools/mixer/mixer_test_loop.cpp
    tools/mixer/mixer_test_relayout.cpp
    tools/mixer/mixer_test_stretch.cpp
    tools/mixer/mixer_test_keybus.cpp
    tools/mixer/mixer_test_config.cpp
    tools/mixer/mixer_test_switch.cpp
    tools/mixer/mixer_test_prime.cpp
    tools/mixer/mixer_test_race.cpp
    tools/mixer/mixer_test_landing.cpp
    tools/mixer/mixer_test_refusal.cpp
    tools/mixer/mixer_test_reprime.cpp
    tools/mixer/mixer_test_load_refusal.cpp
    tools/mixer/mixer_test_lag_carry.cpp
    tools/mixer/mixer_test_retire.cpp
    tools/mixer/mixer_test_play_at.cpp
    tools/mixer/mixer_test_unity.cpp
    tools/mixer/mixer_test_end_count.cpp
    ${KITBAG_METRONOME_SOURCES}
    src/media/streaming_track.cpp
    src/media/looping_source_reader.cpp
    src/mixer/key_bus.cpp
    src/mixer/mixer.cpp
    src/mixer/mixer_keys.cpp
    src/mixer/mixer_render.cpp
    src/mixer/mixer_stretch.cpp
    src/mixer/mixer_prime.cpp
    src/mixer/mixer_handover.cpp
    src/mixer/mixer_play_at.cpp
    src/stretch/time_stretch.cpp
    src/media/audio_source.cpp
    src/media/file_audio_reader.cpp
    src/media/miniaudio_decoder.cpp
    src/media/resampling_source_reader.cpp
    src/media/miniaudio_impl.c
  )
  target_include_directories(mixer_verify PRIVATE src include tools tools/mixer tools/media third_party)
  # mixer_render.cpp's exhaustive CommandType switch is load-bearing here too.
  target_compile_options(mixer_verify PRIVATE -Werror=switch)
  target_link_libraries(mixer_verify PRIVATE signalsmith_stretch Threads::Threads m ${CMAKE_DL_LIBS})

  # Links kitbag_core for the C ABI and the live render it is checked against,
  # and the sources for MixdownJob's reader and free-space seams.
  add_executable(mixdown_verify
    tools/mixdown/mixdown_verify.cpp
    tools/mixdown/mixdown_test_support.cpp
    tools/mixdown/mixdown_test_engine.cpp
    tools/mixdown/mixdown_test_exact.cpp
    tools/mixdown/mixdown_test_stretch.cpp
    tools/mixdown/mixdown_test_lifecycle.cpp
    tools/mixdown/mixdown_test_failure.cpp
    tools/mixdown/mixdown_test_memory.cpp
    src/mixdown/mixdown_job.cpp
    src/mixdown/wav_writer.cpp
    src/media/streaming_track.cpp
    src/media/looping_source_reader.cpp
    src/mixer/key_bus.cpp
    src/mixer/mixer.cpp
    src/mixer/mixer_keys.cpp
    src/mixer/mixer_render.cpp
    src/mixer/mixer_stretch.cpp
    src/mixer/mixer_prime.cpp
    src/mixer/mixer_handover.cpp
    src/mixer/mixer_play_at.cpp
    src/mixer/mixer_snapshot.cpp
    src/stretch/time_stretch.cpp
    src/media/audio_source.cpp
    src/media/file_audio_reader.cpp
    src/media/miniaudio_decoder.cpp
    src/media/resampling_source_reader.cpp
    src/media/miniaudio_impl.c
  )
  target_include_directories(mixdown_verify PRIVATE src include tools tools/mixdown tools/media third_party)
  target_link_libraries(mixdown_verify PRIVATE kitbag_core signalsmith_stretch Threads::Threads m ${CMAKE_DL_LIBS})

  # Links the sources: Player is internal, not exported through the C ABI. It
  # streams a single source through an AudioSource over a real file path, so the
  # tool writes a temp WAV and links the file adapter and Threads, like the mixer.
  add_executable(player_verify
    tools/player/player_verify.cpp
    src/media/streaming_track.cpp
    src/media/looping_source_reader.cpp
    src/player/player.cpp
    src/player/player_render.cpp
    src/media/audio_source.cpp
    src/media/file_audio_reader.cpp
    src/media/miniaudio_decoder.cpp
    src/media/resampling_source_reader.cpp
    src/media/miniaudio_impl.c
  )
  target_include_directories(player_verify PRIVATE src tools tools/media third_party)
  # player_render.cpp's exhaustive CommandType switch is load-bearing here too.
  target_compile_options(player_verify PRIVATE -Werror=switch)
  target_link_libraries(player_verify PRIVATE Threads::Threads m ${CMAKE_DL_LIBS})

  # Threaded seek-race verify (#25): a live Seek during an active render loop must
  # never emit a stale/underflowed block. Links the mixer and player sources plus
  # the file adapter (the player streams a real WAV), and Threads for the loop.
  add_executable(seek_race_verify
    tools/seek_race_verify.cpp
    tools/seek_race_loop.cpp
    src/media/streaming_track.cpp
    src/media/looping_source_reader.cpp
    src/mixer/key_bus.cpp
    src/mixer/mixer.cpp
    src/mixer/mixer_keys.cpp
    src/mixer/mixer_render.cpp
    src/mixer/mixer_stretch.cpp
    src/mixer/mixer_prime.cpp
    src/mixer/mixer_handover.cpp
    src/mixer/mixer_play_at.cpp
    src/stretch/time_stretch.cpp
    src/player/player.cpp
    src/player/player_render.cpp
    src/media/audio_source.cpp
    src/media/file_audio_reader.cpp
    src/media/miniaudio_decoder.cpp
    src/media/resampling_source_reader.cpp
    src/media/miniaudio_impl.c
  )
  target_include_directories(seek_race_verify PRIVATE src tools tools/media third_party)
  target_compile_options(seek_race_verify PRIVATE -Werror=switch)
  target_link_libraries(seek_race_verify PRIVATE signalsmith_stretch Threads::Threads m ${CMAKE_DL_LIBS})

  # Drives the in-memory adapter. That this target links no miniaudio and still
  # passes is what proves the seam: the module depends on SourceReader, not on
  # a decoder. The file adapter gets its own tool below — the seam has two
  # sides and both are compiled into a test.
  add_executable(audio_source_verify
    tools/media/audio_source_verify.cpp
    tools/media/audio_source_test_stream.cpp
    tools/media/audio_source_test_edge.cpp
    tools/rt/spsc_bulk_ring_test.cpp
    src/media/audio_source.cpp
  )
  target_include_directories(audio_source_verify
    PRIVATE src tools tools/media tools/rt)
  target_link_libraries(audio_source_verify PRIVATE Threads::Threads m)

  # The other side: FileAudioReader over a WAV the tool writes at run time, so
  # no binary fixture is committed.
  add_executable(file_audio_reader_verify
    tools/media/file_audio_reader_verify.cpp
    src/media/file_audio_reader.cpp
  src/media/miniaudio_decoder.cpp
    src/media/miniaudio_impl.c
  )
  target_include_directories(file_audio_reader_verify
    PRIVATE src tools tools/media third_party)
  target_link_libraries(file_audio_reader_verify PRIVATE Threads::Threads m ${CMAKE_DL_LIBS})

  # The offline decode path behind kb_analyze_song, over the same run-time WAV.
  add_executable(decoder_verify
    tools/media/decoder_verify.cpp
    src/media/decoder.cpp
    src/media/miniaudio_decoder.cpp
    src/media/miniaudio_impl.c
  )
  target_include_directories(decoder_verify
    PRIVATE src tools tools/media third_party)
  target_link_libraries(decoder_verify PRIVATE Threads::Threads m ${CMAKE_DL_LIBS})

  # The streamed composition reader -> onset/beats -> downbeats + sidecar, plus
  # the non-finite and frame-cap guards. Links sources: AnalyzeSong and
  # WithinFrameCap are internal and the NaN path cannot be reached through a WAV.
  add_executable(analyze_verify
    tools/analysis/analyze_verify.cpp
    tools/analysis/analyze_test_downbeat.cpp
    tools/analysis/analyze_test_equivalence.cpp
    tools/analysis/analyze_test_write_peaks.cpp
    tools/analysis/analyze_test_long_grid.cpp
    tools/analysis/analyze_test_length.cpp
    tools/analysis/analyze_test_damaged.cpp
    tools/analysis/analyze_test_damaged_wav.cpp
    tools/analysis/analyze_test_sustained.cpp
    tools/analysis/analyze_test_meter.cpp
    tools/analysis/analyze_test_stems.cpp
    tools/analysis/analyze_test_constant_tempo.cpp
    tools/analysis/analyze_test_accent.cpp
    src/api/api_analysis.cpp
    src/api/api_constant_tempo.cpp
    src/analysis/constant_tempo.cpp
    src/analysis/wav_declared_length.cpp
    src/analysis/song_analysis.cpp
    src/analysis/bar_one.cpp
    src/analysis/downbeat.cpp
    src/analysis/meter.cpp
    src/analysis/waveform_peaks.cpp
    src/analysis/beat_grid_fit.cpp
    src/analysis/beat_tracker.cpp
    src/analysis/onset_envelope.cpp
    src/dsp/fft.cpp
    src/media/file_audio_reader.cpp
    src/media/miniaudio_decoder.cpp
    src/media/miniaudio_impl.c
  )
  target_include_directories(analyze_verify
    PRIVATE src include tools tools/media third_party)
  target_link_libraries(analyze_verify PRIVATE qm_dsp Threads::Threads m ${CMAKE_DL_LIBS})

  # Replaces global operator new to track the heap's high-water mark, so it is
  # its own binary; links sources because AnalyzeSong is internal.
  add_executable(analyze_memory_verify
    tools/analysis/analyze_memory_verify.cpp
    src/analysis/song_analysis.cpp
    src/analysis/constant_tempo.cpp
    src/analysis/bar_one.cpp
    src/analysis/downbeat.cpp
    src/analysis/meter.cpp
    src/analysis/waveform_peaks.cpp
    src/analysis/beat_grid_fit.cpp
    src/analysis/beat_tracker.cpp
    src/analysis/onset_envelope.cpp
    src/dsp/fft.cpp
  )
  target_include_directories(analyze_memory_verify PRIVATE src include tools)
  target_link_libraries(analyze_memory_verify PRIVATE qm_dsp m)

  # Runs kb_analyze_song on a real file and reports the peak RSS of doing so.
  add_executable(analyze_song tools/analysis/analyze_song_main.cpp)
  target_link_libraries(analyze_song PRIVATE kitbag_core)

  # PitchAnalyzer is linked as sources (internal); the tuning-mode checks drive
  # the C ABI through kitbag_core, whose hidden symbols cannot collide.
  add_executable(tuner_verify tools/tuner/tuner_verify.cpp
    tools/tuner/tuning_mode_test_detect.cpp
    tools/tuner/tuning_mode_test_timing.cpp
    tools/tuner/tuning_mode_test_windows.cpp
    tools/tuner/tuning_mode_test_stability.cpp
    tools/tuner/tuning_mode_test_silence.cpp
    tools/tuner/tuning_mode_test_wrong.cpp
    tools/tuner/tuning_mode_test_modes.cpp
    tools/tuner/tuning_mode_test_edges.cpp
    tools/tuner/tuning_mode_test_counters.cpp
    tools/tuner/tuning_mode_test_octave.cpp
    src/tuner/pitch_analyzer.cpp src/tuner/pitch_detector.cpp
    src/tuner/tuning_mode.cpp src/tuner/tuning_mode_track.cpp
    src/tuner/tuning_rules.cpp src/tuner/note_smoother.cpp
    src/tuner/wrong_string_hint.cpp src/dsp/fft.cpp)
  target_include_directories(tuner_verify PRIVATE src tools)
  target_link_libraries(tuner_verify PRIVATE kitbag_core m)

  add_executable(tone_verify tools/tone/tone_verify.cpp
    tools/tone/tone_measure.cpp
    tools/tone/tone_test_pitch.cpp
    tools/tone/tone_test_clicks.cpp
    tools/tone/tone_test_lifecycle.cpp
    tools/tone/tone_test_detune.cpp
    tools/tone/tone_test_articulation.cpp
    tools/tone/tone_test_queue.cpp
    tools/tone/tone_test_envelope.cpp
    tools/tone/tone_test_instruments.cpp
    tools/tone/tone_test_pad.cpp
    tools/tone/tone_test_samples.cpp
    tools/tone/tone_test_sample_sound.cpp
    tools/tone/tone_test_sample_exact.cpp
    tools/tone/tone_test_sample_reject.cpp
    tools/tone/tone_test_sources.cpp
    tools/tone/tone_test_tables.cpp
    tools/tone/tone_test_zones.cpp
    tools/tone/tone_test_piano.cpp
    tools/tone/tone_period.cpp
    src/tone/sample_player.cpp
    src/tone/tone_source.cpp
    src/tone/tone_pad.cpp
    src/tuner/tuning_rules.cpp)
  target_include_directories(tone_verify PRIVATE src tools)
  target_compile_definitions(tone_verify PRIVATE
    KITBAG_INSTRUMENT_ASSETS="${CMAKE_CURRENT_SOURCE_DIR}/assets/instruments"
    KITBAG_TEST_SCRATCH="${CMAKE_CURRENT_BINARY_DIR}/tone_scratch")
  add_executable(tone_bench tools/tone/tone_bench.cpp)
  target_include_directories(tone_bench PRIVATE src tools)
  target_link_libraries(tone_bench PRIVATE kitbag_core)
  target_compile_definitions(tone_bench PRIVATE
    KITBAG_INSTRUMENT_ASSETS="${CMAKE_CURRENT_SOURCE_DIR}/assets/instruments")
  target_link_libraries(tone_verify PRIVATE kitbag_core Threads::Threads m)

  add_library(click_soak_lib STATIC
    tools/soak/onset_detector.cpp
    tools/soak/click_classifier.cpp
    tools/soak/soak_args.cpp
    tools/soak/soak_audio.cpp
    tools/soak/soak_run.cpp
    tools/soak/soak_print.cpp
    src/media/file_audio_reader.cpp
    src/media/miniaudio_decoder.cpp
    src/media/miniaudio_impl.c
  )
  target_include_directories(click_soak_lib PUBLIC src include tools tools/soak third_party)
  target_link_libraries(click_soak_lib PUBLIC Threads::Threads m ${CMAKE_DL_LIBS})

  add_executable(click_soak tools/soak/click_soak_main.cpp)
  target_link_libraries(click_soak PRIVATE click_soak_lib)

  add_executable(metronome_render tools/soak/metronome_render_main.cpp
    ${KITBAG_METRONOME_SOURCES})
  target_include_directories(metronome_render PRIVATE src include tools/soak tools/media)
  target_link_libraries(metronome_render PRIVATE m)

  add_executable(follow_render tools/soak/follow_render_main.cpp)
  target_include_directories(follow_render PRIVATE tools tools/media tools/soak)
  target_link_libraries(follow_render PRIVATE kitbag_core)

  add_executable(stretch_verify
    tools/stretch/stretch_verify.cpp
    tools/stretch/stretch_test_support.cpp
    tools/stretch/stretch_test_alloc.cpp
    tools/stretch/stretch_test_rate.cpp
    tools/stretch/stretch_test_pitch.cpp
    tools/stretch/stretch_test_latency.cpp
    src/stretch/time_stretch.cpp
    src/tuner/pitch_detector.cpp
    src/dsp/fft.cpp)
  target_include_directories(stretch_verify PRIVATE src tools)
  target_link_libraries(stretch_verify PRIVATE signalsmith_stretch m)

  add_executable(stretch_bench
    tools/stretch/stretch_bench.cpp
    src/stretch/time_stretch.cpp)
  target_include_directories(stretch_bench PRIVATE src tools/stretch)
  target_link_libraries(stretch_bench PRIVATE signalsmith_stretch m)

  add_executable(prime_bench
    tools/mixer/prime_bench.cpp
    src/media/streaming_track.cpp
    src/media/looping_source_reader.cpp
    src/mixer/key_bus.cpp
    src/mixer/mixer.cpp
    src/mixer/mixer_keys.cpp
    src/mixer/mixer_render.cpp
    src/mixer/mixer_stretch.cpp
    src/mixer/mixer_prime.cpp
    src/mixer/mixer_handover.cpp
    src/mixer/mixer_play_at.cpp
    src/stretch/time_stretch.cpp
    src/media/audio_source.cpp
    src/media/file_audio_reader.cpp
    src/media/miniaudio_decoder.cpp
    src/media/resampling_source_reader.cpp
    src/media/miniaudio_impl.c)
  target_include_directories(prime_bench PRIVATE src tools tools/media third_party)
  target_link_libraries(prime_bench PRIVATE signalsmith_stretch Threads::Threads m ${CMAKE_DL_LIBS})

  set(KITBAG_RETIRE_RACE_TOOLS retire_race_verify)
  if(KITBAG_TSAN)
    list(APPEND KITBAG_RETIRE_RACE_TOOLS retire_race_relaxed_tick)
  endif()
  foreach(tool IN LISTS KITBAG_RETIRE_RACE_TOOLS)
    add_executable(${tool} tools/rt/retire_race_verify.cpp src/engine.cpp)
    kitbag_core_flags(${tool})
    target_include_directories(${tool} PRIVATE tools)
    target_link_libraries(${tool} PRIVATE kitbag_core_objects qm_dsp
      signalsmith_stretch Threads::Threads ${CMAKE_DL_LIBS} m)
  endforeach()
  if(KITBAG_TSAN)
    target_compile_definitions(retire_race_relaxed_tick
      PRIVATE KITBAG_TSAN_CONTROL_RELAXED_TICK)
  endif()

  add_executable(device_recovery_verify
    tools/rt/device_recovery_verify.cpp
    tools/rt/device_recovery_test_stop.cpp
    tools/rt/fake_audio_server.cpp
    src/engine.cpp)
  kitbag_core_flags(device_recovery_verify)
  target_include_directories(device_recovery_verify PRIVATE tools)
  target_link_libraries(device_recovery_verify PRIVATE kitbag_core_objects
    qm_dsp signalsmith_stretch Threads::Threads ${CMAKE_DL_LIBS} m)

  add_executable(click_soak_verify
    tools/soak/click_soak_verify.cpp
    tools/soak/click_soak_test_classify.cpp
    tools/soak/click_soak_test_robust.cpp
    tools/soak/click_soak_test_timing.cpp
    tools/soak/click_soak_test_recording_end.cpp
    tools/soak/click_soak_test_cli.cpp
    tools/soak/click_soak_test_metronome.cpp
    ${KITBAG_METRONOME_SOURCES})
  target_include_directories(click_soak_verify PRIVATE tools/media)
  target_link_libraries(click_soak_verify PRIVATE click_soak_lib)
endif()

if(KITBAG_BUILD_TOOLS)
  add_executable(click_sound_verify
    tools/metronome/click_sound_verify.cpp
    tools/metronome/click_sound_test_prepare.cpp
    tools/metronome/click_sound_test_refuse.cpp
    tools/metronome/click_sound_test_voices.cpp
    tools/metronome/click_sound_test_write.cpp
    src/media/file_audio_reader.cpp
    src/media/miniaudio_decoder.cpp
    src/media/miniaudio_impl.c
    src/media/mono_file_stream.cpp
    src/media/part_file.cpp
    src/media/resampling_source_reader.cpp
    src/metronome/click_sound_prepare.cpp
    src/metronome/click_voices.cpp
    src/metronome/sample_voices.cpp)
  target_include_directories(click_sound_verify PRIVATE src include tools tools/media tools/metronome third_party)
  target_link_libraries(click_sound_verify PRIVATE kitbag_core Threads::Threads m ${CMAKE_DL_LIBS})
  target_sources(mixdown_verify PRIVATE src/media/part_file.cpp)
endif()
