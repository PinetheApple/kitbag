package com.kitbag.corenative

internal object BuildDistribution {
  val distribution = Distribution.GITHUB
  val modules = listOf(
    PackageModule(NativeKitbagToolsSpec.NAME, KitbagToolsModule::class.java, ::KitbagToolsModule),
  )
}
