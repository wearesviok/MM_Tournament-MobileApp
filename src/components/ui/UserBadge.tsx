import { Image } from 'expo-image';
import { useState } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { avatarIcon } from '@/config/squad';
import { badgeFace, personInitials } from '@/squad/avatar';
import type { UserAvatar } from '@/squad/types';
import { fontFamily } from '@/theme';

export type BadgeUser = { id: string; name: string; initials?: string; avatar?: Partial<UserAvatar> | null };

/**
 * A person's badge, everywhere a person shows in Squad (cards, member lists, profile, header, chat):
 * 1) their uploaded photo, cropped to a circle; else 2) the built-in icon they picked; else 3) their initials on the
 * name colour they chose (white text, navy on Lime). If the photo can't load, it falls back to the icon or colour.
 * `ring` draws a border inside the given size (e.g. 3 pt lime on list cards).
 */
export function UserBadge({
  user,
  size,
  ring,
  style,
}: {
  user: BadgeUser;
  size: number;
  ring?: { width: number; color: string };
  style?: StyleProp<ViewStyle>;
}) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const face = badgeFace(user.avatar, user.id, !!user.avatar?.photoUrl && failedUri === user.avatar.photoUrl);
  const bw = ring?.width ?? 0;
  const box: ViewStyle = {
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: bw,
    borderColor: ring?.color ?? 'transparent',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: face.kind === 'initials' ? face.bg : face.fallback.bg,
  };
  const inner = size - 2 * bw;

  if (face.kind === 'photo')
    return (
      <View style={[box, style]} accessible={false}>
        <Image source={{ uri: face.uri }} style={{ width: inner, height: inner }} contentFit="cover" onError={() => setFailedUri(face.uri)} accessible={false} />
      </View>
    );
  if (face.kind === 'icon')
    return (
      <View style={[box, style]} accessible={false}>
        <Image source={avatarIcon(face.iconId)!.image} style={{ width: inner, height: inner }} contentFit="cover" accessible={false} />
      </View>
    );
  const initials = (user.initials || personInitials(user.name)).slice(0, 3);
  const fs = Math.round(size * (initials.length > 2 ? 0.27 : 0.32));
  return (
    <View style={[box, style]} accessible={false}>
      <Text style={{ color: face.fg, fontFamily: fontFamily.bodyHeavy, fontSize: fs, includeFontPadding: false }} maxFontSizeMultiplier={1} accessible={false}>
        {initials}
      </Text>
    </View>
  );
}
