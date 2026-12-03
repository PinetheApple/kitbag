import {
  checkToolStatus,
  downloadsTools,
  nativeToolInstaller,
} from '@kitbag/core-native';
import {
  configureToolUpdateCheck,
  getToolInstallStore,
} from '@kitbag/core-state';

if (downloadsTools()) {
  configureToolUpdateCheck({
    downloads: () => nativeToolInstaller().downloads(),
    checkStatus: checkToolStatus,
    afterAccepted: () => getToolInstallStore().getState().refresh(),
  });
}
