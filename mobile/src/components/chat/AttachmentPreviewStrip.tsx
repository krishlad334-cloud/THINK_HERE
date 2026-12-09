import { FileText, X } from 'lucide-react-native';
import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { Attachment } from '@/types';

interface AttachmentPreviewStripProps {
  attachments: Attachment[];
  onRemove: (id: string) => void;
}

/**
 * Horizontal preview strip showing image thumbnails and document chips before sending.
 */
export function AttachmentPreviewStrip({ attachments, onRemove }: AttachmentPreviewStripProps) {
  const { palette } = useTheme();
  if (attachments.length === 0) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[styles.strip, { backgroundColor: palette.surface, borderTopColor: palette.border }]}
      contentContainerStyle={styles.content}
    >
      {attachments.map((att) => {
        const isImage = att.type === 'image' && Boolean(att.url);
        return (
          <View
            key={att.id}
            style={[
              isImage ? styles.imgWrap : styles.docChip,
              { backgroundColor: palette.surfaceSecondary, borderColor: palette.border },
            ]}
          >
            {isImage ? (
              <Image source={{ uri: att.url }} style={styles.thumb} resizeMode="cover" />
            ) : (
              <>
                <FileText size={13} color={palette.accent} />
                <Text style={[styles.docName, { color: palette.text }]} numberOfLines={1}>
                  {att.name}
                </Text>
              </>
            )}
            <Pressable
              onPress={() => onRemove(att.id)}
              hitSlop={6}
              style={isImage ? [styles.imgRemove, { backgroundColor: palette.surface }] : undefined}
            >
              <X size={13} color={palette.danger} />
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: {
    maxHeight: 68,
    borderTopWidth: 1,
  },
  content: {
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  imgWrap: {
    position: 'relative',
    width: 48,
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'visible',
  },
  thumb: {
    width: '100%',
    height: '100%',
    borderRadius: 9,
  },
  imgRemove: {
    position: 'absolute',
    top: -5,
    right: -5,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  docChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  docName: {
    fontSize: 11.5,
    maxWidth: 140,
  },
});
