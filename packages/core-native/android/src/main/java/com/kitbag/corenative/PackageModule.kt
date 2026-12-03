package com.kitbag.corenative

import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext

internal class PackageModule(
  val name: String,
  val type: Class<out NativeModule>,
  val create: (ReactApplicationContext) -> NativeModule,
)
