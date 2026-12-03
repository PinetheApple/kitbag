cmake_minimum_required(VERSION 3.22)
project(kitbag_jsi LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Repo root relative to THIS file (packages/core-native/android/). Everything
# below is anchored here so no absolute path leaks into the build.
get_filename_component(KITBAG_REPO_ROOT "${CMAKE_CURRENT_SOURCE_DIR}/../../.." ABSOLUTE)
set(KITBAG_CORE_DIR "${KITBAG_REPO_ROOT}/native/audio_core")
set(KITBAG_GLUE_DIR "${CMAKE_CURRENT_SOURCE_DIR}/../cpp")

# Build kitbag_core from its own CMakeLists, in place. The build outputs land in
# this module's binary dir; the sources are never touched (§13.8).
add_subdirectory("${KITBAG_CORE_DIR}" "${CMAKE_CURRENT_BINARY_DIR}/audio_core")

add_library(kitbag_jsi SHARED
  "${KITBAG_GLUE_DIR}/KitbagHostObject.cpp"
  "${KITBAG_GLUE_DIR}/KitbagEngine.cpp"
  "${KITBAG_GLUE_DIR}/KitbagCommands.cpp"
  # Wholly #ifdef __ANDROID__, so a no-op TU anywhere else.
  "${KITBAG_GLUE_DIR}/KitbagJni.cpp"
  "${KITBAG_GLUE_DIR}/KitbagJniPattern.cpp"
  "${KITBAG_GLUE_DIR}/KitbagJniTuner.cpp"
  "${KITBAG_GLUE_DIR}/KitbagJniTone.cpp"
  "${KITBAG_GLUE_DIR}/KitbagJniLibrary.cpp"
  "${KITBAG_GLUE_DIR}/KitbagJniMixdown.cpp"
  "${KITBAG_GLUE_DIR}/KitbagJniClickSound.cpp"
  "${KITBAG_GLUE_DIR}/KitbagJniTempo.cpp")

if(NOT DEFINED KITBAG_TOOL_DOWNLOADS)
  message(FATAL_ERROR "KITBAG_TOOL_DOWNLOADS is unset: the distribution flavour passes ON (github) or OFF (fdroid)")
endif()
if(KITBAG_TOOL_DOWNLOADS)
  target_sources(kitbag_jsi PRIVATE
    "${KITBAG_GLUE_DIR}/KitbagJniTools.cpp"
    "${KITBAG_GLUE_DIR}/KitbagToolEval.cpp"
    "${KITBAG_GLUE_DIR}/ToolEvalPlan.cpp"
    "${KITBAG_GLUE_DIR}/VerifiedTools.cpp")
  target_compile_definitions(kitbag_jsi PRIVATE KITBAG_TOOL_DOWNLOADS=1)
endif()

target_include_directories(kitbag_jsi PRIVATE
  "${KITBAG_GLUE_DIR}"
  # kitbag_api.h is the ONE definition of the C ABI (§13.7): included here, never
  # copied. This is the same header native/audio_core exports as PUBLIC.
  "${KITBAG_CORE_DIR}/include"
  # Header-only kitbag::SidecarPath, so the .kwav name has one owner.
  "${KITBAG_CORE_DIR}/src")

# Resolved through prefab: the Gradle module must set `buildFeatures { prefab true }`.
find_package(ReactAndroid REQUIRED CONFIG)
find_package(fbjni REQUIRED CONFIG)

target_link_libraries(kitbag_jsi
  kitbag_core
  ReactAndroid::jsi
  ReactAndroid::reactnative
  fbjni::fbjni
  log)
