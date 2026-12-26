import { memo } from 'react';
import { useTheme } from '@/store/theme/hook';
import Text from '@/components/common/Text';
import { SvgIcon } from '@/components/common/SvgIcon';
import { View } from 'react-native';
import InputItem, { type InputItemProps } from '../../components/InputItem';
import { useI18n } from '@/lang';
import { useSettingValue } from '@/store/setting/hook';
import { updateSetting } from '@/core/common';
import { createStyle, toast } from '@/utils/tools';
import Button from '../../components/Button';
// 手动设置与自动续期共用凭据保存流程。
import { setWyCookie } from '@/core/wySession';

export default memo(() => {
  const t = useI18n();
  const theme = useTheme();
  const cookie = useSettingValue('common.wy_cookie');
  const serpApiKey = useSettingValue('common.wy_serpapi_key');

  const setCookie = (val: string) => {
    // 本地先保存，原生同步失败时保留凭据供应用请求使用。
    void setWyCookie(val).catch(() => {
      toast('Cookie 已保存，网页登录 Cookie 同步失败', 'long');
    });
  };

  const handleChanged: InputItemProps['onChanged'] = (text, callback) => {
    callback(text);
    setCookie(text);
  };

  const handleSerpApiKeyChanged: InputItemProps['onChanged'] = (text, callback) => {
    callback(text);
    updateSetting({ 'common.wy_serpapi_key': text.trim() });
  };

  const handleShowLoginModal = () => {
    // 触发全局事件
    global.app_event.emit('showWebLogin');
  };

  return (
    <View>
      <View style={[styles.status, { backgroundColor: theme['c-primary-background'] }]}>
        <SvgIcon name="tab-netease" rawSize={32} color={theme.isDark ? '#FF9999' : '#C73B42'} />
        <Text style={{ flex: 1 }} color={theme['c-primary-font']} size={14}>
          {t(cookie ? 'setting_cookie_saved' : 'setting_cookie_missing')}
        </Text>
        <Button style={{ flexGrow: 0, backgroundColor: theme['c-content-background'] }} onPress={handleShowLoginModal}>{t('setting_web_login')}</Button>
      </View>
      <InputItem
        value={cookie}
        label={t('setting_basic_wy_cookie')}
        onChanged={handleChanged}
        placeholder={t('setting_basic_wy_cookie_placeholder')}
      />
      <InputItem
        value={serpApiKey}
        label="SerpApi API Key"
        onChanged={handleSerpApiKeyChanged}
        placeholder={t('setting_search_key_hint')}
      />
    </View>
  );
});

const styles = createStyle({
  status: {
    marginVertical: 8, padding: 10, borderRadius: 16, gap: 10,
    flexDirection: 'row', alignItems: 'center',
  },
});
