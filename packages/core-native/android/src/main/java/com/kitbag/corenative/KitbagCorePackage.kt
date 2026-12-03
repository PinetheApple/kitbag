package com.kitbag.corenative

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

class KitbagCorePackage : BaseReactPackage() {
  private val modules = (coreModules + BuildDistribution.modules).associateBy { it.name }

  override fun getModule(
    name: String,
    reactContext: ReactApplicationContext,
  ): NativeModule? = modules[name]?.create?.invoke(reactContext)

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider =
    ReactModuleInfoProvider { modules.mapValues { (name, module) -> turboModule(name, module.type) } }

  private fun turboModule(name: String, type: Class<out NativeModule>) =
    ReactModuleInfo(name, type.name, false, false, false, true)

  private companion object {
    val coreModules = listOf(
      PackageModule(NativeKitbagCommandsSpec.NAME, KitbagCommandsModule::class.java, ::KitbagCommandsModule),
      PackageModule(NativeKitbagLibrarySpec.NAME, KitbagLibraryModule::class.java, ::KitbagLibraryModule),
      PackageModule(NativeKitbagStemDeckSpec.NAME, KitbagStemDeckModule::class.java, ::KitbagStemDeckModule),
      PackageModule(NativeKitbagMediaSessionsSpec.NAME, KitbagMediaSessionsModule::class.java, ::KitbagMediaSessionsModule),
    )
  }
}
