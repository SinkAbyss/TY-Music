import { memo } from 'react'
import { View, TouchableOpacity } from 'react-native'

import Section from '../components/Section'

import { createStyle, openUrl } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'

export default memo(() => {
  const theme = useTheme()
  const t = useI18n()
  const openHomePage = () => {
    void openUrl('https://github.com/souvenp/lx-netease-music-mobile#readme')
  }

  const textLinkStyle = {
    ...styles.text,
    flexShrink: 1,
    color: theme['c-primary-font'],
  } as const

  return (
    <Section title={t('setting_about')}>
      <View style={styles.part}>
        <Text style={styles.text}>天依音乐（TY Music）由 SinkAbyss 独立维护，是非官方衍生版本。基于 LX-N Music，音源合并功能改编自 LX-N-MUSIC-PLUS。LX-N 上游仓库</Text>
        <TouchableOpacity onPress={openHomePage} style={styles.btn}>
          <SvgIcon name="external" rawSize={17} color={theme['c-primary-font']} />
          <Text style={textLinkStyle}>https://github.com/souvenp/lx-netease-music-mobile</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>
          由于软件开发的初衷仅是为了对新技术的学习与研究，因此软件直至停止维护都将会一直保持纯净。
        </Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>
          目前本项目的原始发布地址<Text style={styles.boldText}>只有 GitHub</Text>
          ，其他渠道均为第三方转载发布，可信度请自行鉴别。
        </Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>
          <Text style={styles.boldText}>
            本项目没有微信公众号之类的所谓「官方账号」，也未在小米、华为、vivo
            等应用商店发布同名应用，谨防被骗！
          </Text>
        </Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>
          若你使用过程中遇到<Text style={styles.boldText}>广告</Text>或者
          <Text style={styles.boldText}>引流</Text>
          （如需要加群、关注公众号之类才能使用或者升级）的信息，则表明你当前运行的软件是「第三方修改版」。
        </Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>
          若在升级新版本时提示「<Text style={styles.boldText}>签名不一致</Text>
          」，请核对安装包来源和签名，卸载前请先备份本地数据。
        </Text>
      </View>
    </Section>
  )
})

const styles = createStyle({
  part: {
    paddingVertical: 12,
    gap: 6,
  },
  text: {
    fontSize: 14,
    textAlignVertical: 'bottom',
  },
  boldText: {
    fontSize: 14,
    fontWeight: 'bold',
    textAlignVertical: 'bottom',
  },
  btn: {
    minHeight: 44,
    alignItems: 'center',
    gap: 6,
    flexDirection: 'row',
  },
})
