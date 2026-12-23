const { AndroidConfig, withStringsXml } = require('expo/config-plugins');
const path = require('path');

// 안드로이드 홈 화면 이름의 기본값(values/strings.xml)을 영어 이름으로 바꾼다.
// 기본값은 app.json의 name(한국어)이라, 지원하지 않는 언어의 폰에서 한국어 이름이 나온다. 앱 안의 글자도 그런 폰에서는 영어다.
// name을 바꾸면 iOS 타깃 이름까지 바뀌어서 여기서만 바꾼다. 한국어·일본어·중국어 이름은 app.json의 locales가 values-b+ko 등으로 따로 만든다.
module.exports = (config) =>
  withStringsXml(config, (mod) => {
    const { android } = require(path.join(mod.modRequest.projectRoot, 'locales', 'en.json'));
    const item = AndroidConfig.Resources.buildResourceItem({ name: 'app_name', value: android.app_name });
    mod.modResults = AndroidConfig.Strings.setStringItem([item], mod.modResults);
    return mod;
  });
