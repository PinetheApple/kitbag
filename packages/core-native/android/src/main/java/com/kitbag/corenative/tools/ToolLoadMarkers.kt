package com.kitbag.corenative.tools

import com.kitbag.corenative.library.JsonStateFile
import org.json.JSONArray
import org.json.JSONObject

internal interface ToolLoadMarking {
  fun isStopped(id: String): Boolean

  fun markLoading(id: String)

  fun markEnded(id: String)
}

internal data class ToolStartState(val diedLoading: List<String>, val stopped: List<String>)

internal class ToolLoadMarkers(
  private val file: JsonStateFile,
  private val isToolId: (String) -> Boolean,
) : ToolLoadMarking {
  private class Saved(val loading: List<String>, val deaths: Map<String, Int>)

  private val loadingNow = linkedSetOf<String>()
  private val deaths = mutableMapOf<String, Int>()
  private var start: ToolStartState? = null

  @Synchronized
  fun startState(): ToolStartState = ensureStarted()

  @Synchronized
  override fun isStopped(id: String): Boolean = id in ensureStarted().stopped

  @Synchronized
  override fun markLoading(id: String) {
    ensureStarted()
    if (loadingNow.add(id)) save()
  }

  @Synchronized
  override fun markEnded(id: String) {
    ensureStarted()
    if (loadingNow.remove(id)) save()
  }

  @Synchronized
  fun forget(id: String) {
    val current = ensureStarted()
    start = ToolStartState(current.diedLoading - id, current.stopped - id)
    if (deaths.remove(id) != null) save()
  }

  private fun ensureStarted(): ToolStartState = start ?: takeStart()

  private fun takeStart(): ToolStartState {
    val saved = readSaved()
    deaths.putAll(saved.deaths)
    for (id in saved.loading) deaths[id] = (deaths[id] ?: 0) + 1
    return ToolStartState(saved.loading, stopForThisStartOnly(saved.loading)).also {
      start = it
      save()
    }
  }

  private fun stopForThisStartOnly(diedLoading: List<String>): List<String> {
    val stopped = diedLoading.filter { deaths.getValue(it) >= DEATHS_TO_STOP }
    stopped.forEach(deaths::remove)
    return stopped
  }

  private fun readSaved(): Saved {
    val nothing = Saved(emptyList(), emptyMap())
    return file.read(nothing, ::parse) ?: nothing.also { file.setAside() }
  }

  private fun parse(json: JSONObject): Saved {
    val loading = json.optJSONArray(LOADING_FIELD) ?: JSONArray()
    val ids = (0 until loading.length()).mapNotNull { loading.opt(it) as? String }.filter(isToolId).distinct()
    val counts = json.optJSONObject(DEATHS_FIELD) ?: JSONObject()
    val deaths = counts.keys().asSequence().filter(isToolId)
      .mapNotNull { id -> (counts.opt(id) as? Int)?.takeIf { it > 0 }?.let { id to it } }
      .toMap()
    return Saved(ids, deaths)
  }

  private fun save() {
    if (loadingNow.isEmpty() && deaths.isEmpty()) {
      file.delete()
      return
    }
    file.write(
      JSONObject()
        .put(LOADING_FIELD, JSONArray(loadingNow.toList()))
        .put(DEATHS_FIELD, JSONObject(deaths.toMap())),
    )
  }

  private companion object {
    const val LOADING_FIELD = "loading"
    const val DEATHS_FIELD = "deaths"
    const val DEATHS_TO_STOP = 2
  }
}
