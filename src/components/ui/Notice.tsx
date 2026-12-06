import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { T } from '@/screens/onboarding/kit';
import { jt } from '@/theme';

/** A white card with a message and an optional action. `tone="error"` is the load-failed state with a Retry. */
export function Notice({
  text,
  action,
  onAction,
  tone = 'empty',
  style,
}: {
  text: string;
  action?: string;
  onAction?: () => void;
  tone?: 'empty' | 'error';
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.notice, style]} accessibilityLiveRegion={tone === 'error' ? 'polite' : undefined}>
      <T size={14.5} w={800} color={jt.ink} lh={20}>
        {text}
      </T>
      {action && (
        <Pressable onPress={onAction} accessibilityRole="button" style={[styles.noticeBtn, tone === 'error' ? styles.noticeBtnErr : null]}>
          <T size={13.5} w={900} color={tone === 'error' ? jt.lime : jt.ink}>
            {action}
          </T>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { marginHorizontal: 20, backgroundColor: jt.white, borderRadius: 22, padding: 16, gap: 12, alignItems: 'flex-start' },
  noticeBtn: { height: 42, borderRadius: 21, backgroundColor: jt.lime, paddingHorizontal: 16, justifyContent: 'center' },
  noticeBtnErr: { backgroundColor: jt.deep },
});
