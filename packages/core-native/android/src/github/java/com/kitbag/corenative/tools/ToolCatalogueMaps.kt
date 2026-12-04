package com.kitbag.corenative.tools

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap

internal class ToolCatalogueMaps(
  private val newMap: () -> WritableMap = Arguments::createMap,
  private val newArray: () -> WritableArray = Arguments::createArray,
) {
  fun catalogue(catalogue: ToolCatalogue): WritableMap =
    newMap().apply {
      putString("hostVersionName", catalogue.index?.hostVersionName)
      putString("indexProblem", catalogue.indexProblem?.code)
      putString("highWaterProblem", catalogue.highWaterProblem?.code)
      putArray("tools", newArray().apply { catalogue.ids.forEach { pushMap(tool(catalogue, it)) } })
    }

  private fun tool(catalogue: ToolCatalogue, id: String): WritableMap {
    val entry = catalogue.index?.entry(id)
    val local = catalogue.installed.firstOrNull { it.id == id }
    val lifecycle = catalogue.lifecycles[id]
    return newMap().apply {
      putString("toolId", id)
      putString("name", entry?.name)
      putString("icon", entry?.icon)
      putString("summary", entry?.summary)
      putString("version", entry?.version)
      putDouble("sizeBytes", (entry?.size ?: 0L).toDouble())
      putArray("capabilities", strings(entry?.capabilities))
      putDouble("unpackedBytes", (entry?.unpackedSize ?: 0L).toDouble())
      putArray("requires", strings(entry?.requires))
      putBooleanOrNull("hasHomeTile", entry?.hasHomeTile)
      putString("installedVersion", local?.manifest?.version)
      putString("installedManifestSha256", local?.manifestSha256)
      putDouble("installedBytes", (local?.bytes ?: 0L).toDouble())
      putString("installedProblem", local?.problem?.code)
      putString("highWaterVersion", catalogue.highWater[id]?.version)
      putMapOrNull("installedManifest", local?.manifest?.let(::manifest))
      putString("lifecycle", lifecycle?.lifecycle?.code)
      putBoolean("replacementAvailable", lifecycle?.replacementAvailable == true)
    }
  }

  private fun manifest(manifest: ToolManifest): WritableMap =
    newMap().apply {
      putString("name", manifest.name)
      putString("icon", manifest.icon)
      putString("summary", manifest.summary)
      putArray("routes", strings(manifest.routes))
      putMapOrNull("homeTile", manifest.homeTile?.let(::homeTile))
      putArray("requires", strings(manifest.requires))
      putArray("capabilities", strings(manifest.capabilities))
      putDouble("unpackedBytes", manifest.size.toDouble())
      putString("builtWith", manifest.builtWith)
      putString("changelog", manifest.changelog)
    }

  private fun homeTile(tile: ToolHomeTile): WritableMap =
    newMap().apply {
      putString("label", tile.label)
      putString("route", tile.route)
    }

  private fun strings(values: List<String>?): WritableArray = newArray().apply { values?.forEach(::pushString) }

  private fun WritableMap.putMapOrNull(key: String, value: WritableMap?) {
    if (value == null) putNull(key) else putMap(key, value)
  }

  private fun WritableMap.putBooleanOrNull(key: String, value: Boolean?) {
    if (value == null) putNull(key) else putBoolean(key, value)
  }
}
