import React from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { RADIUS } from '../theme/tokens';
import { FONTS, TYPE } from '../theme/typography';

interface PhotoPreviewModalProps {
  visible: boolean;
  uri: string | null;
  caption?: string | null;
  subtitle?: string | null;
  onClose: () => void;
}

export function PhotoPreviewModal({
  visible,
  uri,
  caption,
  subtitle,
  onClose,
}: PhotoPreviewModalProps) {
  if (!uri) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close photo preview"
          style={styles.dismissLayer}
        />

        <SafeAreaView pointerEvents="box-none" style={styles.safeWrap}>
          <View style={styles.topRow}>
            <View style={{ flex: 1 }}>
              {caption ? (
                <Text numberOfLines={1} style={[styles.captionText, { color: '#F4EFE4' }]}>
                  {caption}
                </Text>
              ) : null}
              {subtitle ? (
                <Text numberOfLines={1} style={[TYPE.captionUnit, { color: '#B3AC9D' }]}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close photo preview"
              style={({ pressed }) => [
                styles.closeBtn,
                { opacity: pressed ? 0.78 : 1 },
              ]}
            >
              <Ionicons name="close" size={22} color="#F4EFE4" />
            </Pressable>
          </View>

          <View pointerEvents="box-none" style={styles.imageStage}>
            <Image source={{ uri }} style={styles.fullImage} resizeMode="contain" />
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 11, 10, 0.94)',
  },
  dismissLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  safeWrap: {
    flex: 1,
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
  },
  captionText: {
    fontFamily: FONTS.displayBlack,
    fontSize: 24,
    lineHeight: 26,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.lg,
    backgroundColor: 'rgba(37, 35, 31, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(244, 239, 228, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageStage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullImage: {
    width: '100%',
    height: '100%',
    borderRadius: RADIUS.lg,
  },
});
