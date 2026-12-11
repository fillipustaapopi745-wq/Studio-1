package com.example

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class ExampleRobolectricTest {

  @Test
  fun `read string from context`() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    val appName = context.getString(R.string.app_name)
    assertEquals("PRISM FX", appName)
  }

  @Test
  fun `verify offline assets exist`() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    val assets = context.assets.list("prism-fx")
    assertNotNull(assets)
    val files = assets!!.toList()
    assertTrue(files.contains("index.html"))
  }
}
