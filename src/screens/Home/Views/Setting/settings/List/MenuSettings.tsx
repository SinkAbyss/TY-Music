import { memo } from 'react';
import Section from '../../components/Section';
import CheckBoxItem from '../../components/CheckBoxItem';
import { useI18n } from '@/lang';
import { useSettingValue } from '@/store/setting/hook';
import { updateSetting } from '@/core/common';

type MenuSettingKey =
  | 'menu.playLater'
  | 'menu.share'
  | 'menu.playMV'
  | 'menu.songDetail'
  | 'menu.dislike'

const SettingItem = ({ settingKey, label }: { settingKey: MenuSettingKey; label: string }) => {
  const value = useSettingValue(settingKey);
  const handleChange = (newValue: boolean) => {
    updateSetting({ [settingKey]: newValue });
  };

  return (
    <CheckBoxItem
      check={value}
      onChange={handleChange}
      label={label}
    />
  );
};

export default memo(() => {
  const t = useI18n();
  return (
    <Section title={t('setting_song_menu')}>
      <SettingItem settingKey="menu.playLater" label={t('play_later')} />
      <SettingItem settingKey="menu.share" label={t('setting_song_copy')} />
      <SettingItem settingKey="menu.playMV" label={t('play_MV')} />
      <SettingItem settingKey="menu.songDetail" label={t('song_info_details')} />
      <SettingItem settingKey="menu.dislike" label={t('dislike')} />
    </Section>
  );
});
