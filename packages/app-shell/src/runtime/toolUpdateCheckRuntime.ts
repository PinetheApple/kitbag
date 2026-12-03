import { checkToolStatus, nativeToolInstaller } from '@kitbag/core-native';
import {
  configureToolUpdateCheck,
  getToolInstallStore,
} from '@kitbag/core-state';

configureToolUpdateCheck({
  downloads: () => nativeToolInstaller().downloads(),
  checkStatus: checkToolStatus,
  afterAccepted: () => getToolInstallStore().getState().refresh(),
});
