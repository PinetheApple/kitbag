package com.kitbag.corenative.tools

import com.kitbag.corenative.library.JsonStateFile
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files

class ToolLoadMarkersTest {
  private val dir: File = Files.createTempDirectory("kitbag-markers").toFile().apply { deleteOnExit() }
  private val file = File(dir, MARKER_FILE)
  private val warnings = mutableListOf<String>()

  private fun markers() =
    ToolLoadMarkers(JsonStateFile(file, "test") { message, _ -> warnings += message }) { RULES.id.matches(it) }

  private fun dieLoading(id: String = TestTool.ID): ToolStartState {
    val start = markers()
    start.loading(id)
    return start.startState()
  }

  private fun stopped() = markers().startState().stopped

  @Test
  fun `a tool being loaded is on disk until its load ends`() {
    val markers = markers()

    markers.loading(TestTool.ID)
    assertTrue(file.readText().contains(TestTool.ID))

    markers.ended(TestTool.ID)
    assertFalse(file.exists())
  }

  @Test
  fun `ending another tool's load keeps this one's marker`() {
    val markers = markers()
    markers.loading(TestTool.ID)
    markers.loading(OTHER_ID)

    markers.ended(OTHER_ID)

    assertEquals(listOf(TestTool.ID), markers().startState().diedLoading)
  }

  @Test
  fun `a death while loading is reported once by the next start, without stopping the tool`() {
    dieLoading()

    val next = markers()
    assertEquals(listOf(TestTool.ID), next.startState().diedLoading)
    assertEquals(emptyList<String>(), next.startState().stopped)
    assertEquals(emptyList<String>(), markers().startState().diedLoading)
  }

  @Test
  fun `a load started this process is not reported as a death`() {
    val markers = markers()
    markers.loading(TestTool.ID)

    assertEquals(emptyList<String>(), markers.startState().diedLoading)
  }

  @Test
  fun `the start that finds a second death in a row stops the tool`() {
    dieLoading()
    dieLoading()

    assertEquals(listOf(TestTool.ID), stopped())
  }

  @Test
  fun `a load that ends without rendering does not break the run of deaths`() {
    dieLoading()
    markers().apply {
      loading(TestTool.ID)
      ended(TestTool.ID)
    }
    dieLoading()

    assertEquals(listOf(TestTool.ID), stopped())
  }

  @Test
  fun `the start after a stop tries the tool again, and it needs two new deaths to stop`() {
    dieLoading()
    dieLoading()
    assertEquals(listOf(TestTool.ID), stopped())

    assertEquals(emptyList<String>(), stopped())
    dieLoading()
    assertEquals(emptyList<String>(), stopped())
    dieLoading()
    assertEquals(listOf(TestTool.ID), stopped())
  }

  @Test
  fun `forgetting a tool's deaths starts its count again`() {
    dieLoading()
    markers().apply {
      loading(TestTool.ID)
      forget(TestTool.ID)
      ended(TestTool.ID)
    }

    dieLoading()

    assertEquals(emptyList<String>(), stopped())
    assertTrue(file.exists())
  }

  @Test
  fun `deaths are counted per tool`() {
    dieLoading(TestTool.ID)
    dieLoading(OTHER_ID)

    assertEquals(emptyList<String>(), stopped())
  }

  @Test
  fun `an unreadable marker file reports nothing, warns and is cleared`() {
    file.writeText("{not json")

    assertEquals(ToolStartState(emptyList(), emptyList()), markers().startState())
    assertEquals(1, warnings.size)
    assertFalse(file.exists())
  }

  @Test
  fun `entries that are not tool ids or counts are dropped`() {
    file.writeText(
      """{"loading":["../x","${TestTool.ID}",7],"deaths":{"../x":5,"${OTHER_ID}":"many","${TestTool.ID}":1}}""",
    )

    val start = markers().startState()

    assertEquals(listOf(TestTool.ID), start.diedLoading)
    assertEquals(listOf(TestTool.ID), start.stopped)
  }

  private companion object {
    const val MARKER_FILE = ".loading.json"
    const val OTHER_ID = "other"
  }
}
