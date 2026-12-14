import * as Clipboard from 'expo-clipboard';
import {
  Copy,
  FileText,
  Forward,
  Info,
  PhoneCall,
  Reply,
  Share2,
  Star,
  Trash2,
  Video,
} from 'lucide-react-native';
import React from 'react';
import { Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppButton } from '@/components/AppButton';
import { CHAT_STATUS_OPTIONS, QUICK_REACTIONS } from '@/constants/chat';
import { useTheme } from '@/contexts/ThemeContext';
import { RADII } from '@/theme/tokens';
import { Attachment, CallRecord, ChatMessage, Conversation, Thought } from '@/types';
import { shareOrDownloadAttachment } from '@/utils/fileActions';
import { formatCallTimer, formatDate } from '@/utils/formatters';

interface ChatRoomModalsProps {
  selectedMsg: ChatMessage | null;
  onCloseSelected: () => void;
  infoMsg: ChatMessage | null;
  onCloseInfo: () => void;
  forwardingMsg: ChatMessage | null;
  onCloseForward: () => void;
  showStatusModal: boolean;
  onCloseStatusModal: () => void;
  showContextModal: boolean;
  onCloseContextModal: () => void;
  lightboxImageUrl: string | null;
  onCloseLightbox: () => void;
  conversations: Conversation[];
  convId: string | null;
  isClientRole: boolean;
  userId?: string | null;
  userRole?: string;
  activeThought: Thought | null;
  sharedAttachments: Attachment[];
  roomCalls?: CallRecord[];
  onReply: (msg: ChatMessage) => void;
  onOpenForward: (msg: ChatMessage) => void;
  onOpenInfo: (msg: ChatMessage) => void;
  onToggleReaction: (msgId: string, emoji: string) => void;
  onToggleStar: (msgId: string) => boolean;
  onHideForMe: (msgId: string) => void;
  onDeleteForEveryone: (msgId: string) => void;
  onForwardToConv: (conv: Conversation) => void;
  onUpdateStatus: (status: string) => void;
  onOpenThoughtDetail: (thoughtId: string) => void;
  onNotify: (title: string, message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

/**
 * Action sheets, context drawer, forward picker, and lightbox modals for ChatRoomScreen.
 */
export function ChatRoomModals({
  selectedMsg,
  onCloseSelected,
  infoMsg,
  onCloseInfo,
  forwardingMsg,
  onCloseForward,
  showStatusModal,
  onCloseStatusModal,
  showContextModal,
  onCloseContextModal,
  lightboxImageUrl,
  onCloseLightbox,
  conversations,
  convId,
  isClientRole,
  userId,
  userRole,
  activeThought,
  sharedAttachments,
  roomCalls = [],
  onReply,
  onOpenForward,
  onOpenInfo,
  onToggleReaction,
  onToggleStar,
  onHideForMe,
  onDeleteForEveryone,
  onForwardToConv,
  onUpdateStatus,
  onOpenThoughtDetail,
  onNotify,
}: ChatRoomModalsProps) {
  const { palette } = useTheme();
  const forwardTargets = conversations.filter((c) => c.id !== convId);
  const canDeleteSelectedForEveryone = Boolean(
    selectedMsg &&
      (String(selectedMsg.senderId) === String(userId) || userRole === 'admin')
  );

  return (
    <>
      <Modal
        visible={Boolean(selectedMsg)}
        transparent
        animationType="fade"
        onRequestClose={onCloseSelected}
      >
        <Pressable style={styles.modalBackdrop} onPress={onCloseSelected}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[
              styles.compactPopup,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <View
              style={[
                styles.emojiBar,
                { backgroundColor: palette.surfaceSecondary, borderColor: palette.borderSubtle },
              ]}
            >
              {QUICK_REACTIONS.map((emoji) => (
                <Pressable
                  key={emoji}
                  onPress={() => {
                    if (selectedMsg) onToggleReaction(selectedMsg.id, emoji);
                    onCloseSelected();
                  }}
                  style={styles.emojiBtn}
                >
                  <Text style={{ fontSize: 18 }}>{emoji}</Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              onPress={() => {
                if (selectedMsg) onReply(selectedMsg);
                onCloseSelected();
              }}
              style={styles.popupRow}
            >
              <Reply size={15} color={palette.textSecondary} />
              <Text style={[styles.popupLabel, { color: palette.text }]}>Reply</Text>
            </Pressable>

            {selectedMsg?.text ? (
              <Pressable
                onPress={async () => {
                  await Clipboard.setStringAsync(selectedMsg.text);
                  onNotify('Copied', 'Message copied to clipboard.', 'info');
                  onCloseSelected();
                }}
                style={styles.popupRow}
              >
                <Copy size={15} color={palette.textSecondary} />
                <Text style={[styles.popupLabel, { color: palette.text }]}>Copy</Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => {
                if (selectedMsg) {
                  const starred = onToggleStar(selectedMsg.id);
                  onNotify(starred ? 'Starred' : 'Unstarred', 'Updated message bookmark.', 'info');
                }
                onCloseSelected();
              }}
              style={styles.popupRow}
            >
              <Star
                size={15}
                color="#f59e0b"
                fill={selectedMsg?.isStarred ? '#f59e0b' : 'none'}
              />
              <Text style={[styles.popupLabel, { color: palette.text }]}>
                {selectedMsg?.isStarred ? 'Unstar' : 'Star'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                if (selectedMsg) onOpenForward(selectedMsg);
                onCloseSelected();
              }}
              style={styles.popupRow}
            >
              <Forward size={15} color={palette.textSecondary} />
              <Text style={[styles.popupLabel, { color: palette.text }]}>Forward</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                if (selectedMsg) onOpenInfo(selectedMsg);
                onCloseSelected();
              }}
              style={styles.popupRow}
            >
              <Info size={15} color={palette.textSecondary} />
              <Text style={[styles.popupLabel, { color: palette.text }]}>Info</Text>
            </Pressable>

            <View style={[styles.popupDivider, { backgroundColor: palette.borderSubtle }]} />

            <Pressable
              onPress={() => {
                if (selectedMsg) onHideForMe(selectedMsg.id);
                onCloseSelected();
              }}
              style={styles.popupRow}
            >
              <Trash2 size={15} color={palette.textMuted} />
              <Text style={[styles.popupLabel, { color: palette.textSecondary }]}>Delete for Me</Text>
            </Pressable>

            {canDeleteSelectedForEveryone && selectedMsg ? (
              <Pressable
                onPress={() => {
                  onDeleteForEveryone(selectedMsg.id);
                  onCloseSelected();
                }}
                style={styles.popupRow}
              >
                <Trash2 size={15} color={palette.danger} />
                <Text style={[styles.popupLabel, { color: palette.danger }]}>
                  Delete for Everyone
                </Text>
              </Pressable>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={Boolean(infoMsg)}
        transparent
        animationType="fade"
        onRequestClose={onCloseInfo}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.actionSheet, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.sheetTitle, { color: palette.text }]}>Message Details</Text>
            <Text style={{ color: palette.textSecondary, fontSize: 13 }}>
              Sender: {infoMsg?.senderName}
            </Text>
            <Text style={{ color: palette.textSecondary, fontSize: 13 }}>
              Sent: {formatDate(infoMsg?.createdAt)}
            </Text>
            <Text style={{ color: palette.textSecondary, fontSize: 13 }}>
              Status: {infoMsg?.isRead ? 'Read by recipient' : 'Delivered'}
            </Text>
            <AppButton title="Close" onPress={onCloseInfo} style={{ marginTop: 8 }} />
          </View>
        </View>
      </Modal>

      <Modal
        visible={Boolean(forwardingMsg)}
        transparent
        animationType="slide"
        onRequestClose={onCloseForward}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.actionSheet, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.sheetTitle, { color: palette.text }]}>Forward Message To</Text>
            {forwardTargets.length === 0 ? (
              <Text style={{ color: palette.textMuted, fontSize: 13, paddingVertical: 10 }}>
                No other active consultation rooms available to forward to.
              </Text>
            ) : (
              <ScrollView style={{ maxHeight: 260 }}>
                {forwardTargets.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => onForwardToConv(c)}
                    style={styles.sheetRow}
                  >
                    <Text style={{ color: palette.text, fontWeight: '700', fontSize: 14 }}>
                      {isClientRole ? c.consultantName : c.clientName}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            <AppButton title="Cancel" variant="outline" onPress={onCloseForward} />
          </View>
        </View>
      </Modal>

      <Modal
        visible={showStatusModal}
        transparent
        animationType="fade"
        onRequestClose={onCloseStatusModal}
      >
        <Pressable style={styles.modalBackdrop} onPress={onCloseStatusModal}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[styles.actionSheet, { backgroundColor: palette.card, borderColor: palette.border }]}
          >
            <Text style={[styles.sheetTitle, { color: palette.text }]}>
              Update Consultation Status
            </Text>
            {CHAT_STATUS_OPTIONS.map((opt) => (
              <Pressable
                key={opt.value}
                onPress={() => {
                  onUpdateStatus(opt.value);
                  onCloseStatusModal();
                }}
                style={styles.sheetRow}
              >
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: opt.dotColor }} />
                <Text style={[styles.sheetLabel, { color: palette.text }]}>{opt.label}</Text>
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={showContextModal}
        transparent
        animationType="slide"
        onRequestClose={onCloseContextModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.actionSheet, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.sheetTitle, { color: palette.text }]}>Consultation Context</Text>
            {activeThought ? (
              <>
                <Text style={{ color: palette.text, fontSize: 14.5, fontWeight: '800' }}>
                  {activeThought.title}
                </Text>
                <Text style={{ color: palette.textSecondary, fontSize: 12.5, lineHeight: 18 }}>
                  {activeThought.description}
                </Text>
                <AppButton
                  title="Open Full Thought & Solutions"
                  size="sm"
                  onPress={() => {
                    onCloseContextModal();
                    onOpenThoughtDetail(activeThought.id);
                  }}
                />
              </>
            ) : null}

            <Text style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '800', marginTop: 6 }}>
              SHARED FILES ({sharedAttachments.length})
            </Text>
            <ScrollView style={{ maxHeight: 180 }}>
              {sharedAttachments.map((att, idx) => (
                <View key={att.id || idx} style={styles.sheetRow}>
                  <Pressable
                    onPress={() => att.url && Linking.openURL(att.url).catch(() => {})}
                    style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                  >
                    <FileText size={15} color={palette.accent} />
                    <Text style={{ color: palette.text, fontSize: 12.5, flex: 1 }} numberOfLines={1}>
                      {att.name}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => shareOrDownloadAttachment(att.url, att.name)}
                    hitSlop={6}
                    style={{ padding: 4 }}
                  >
                    <Share2 size={15} color={palette.accent} />
                  </Pressable>
                </View>
              ))}
            </ScrollView>

            {roomCalls.length > 0 ? (
              <>
                <Text
                  style={{ color: palette.textMuted, fontSize: 11.5, fontWeight: '800', marginTop: 6 }}
                >
                  RECENT CALLS ({roomCalls.length})
                </Text>
                <ScrollView style={{ maxHeight: 130 }}>
                  {roomCalls.map((call, idx) => {
                    const isVideo = call.callType === 'video';
                    const secs = Number(call.durationSeconds || 0);
                    return (
                      <View
                        key={String(call.id || call._id || idx)}
                        style={[styles.sheetRow, { justifyContent: 'space-between' }]}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          {isVideo ? (
                            <Video size={15} color={palette.accent} />
                          ) : (
                            <PhoneCall size={15} color={palette.accent} />
                          )}
                          <Text style={{ color: palette.text, fontSize: 12.5, fontWeight: '600' }}>
                            {isVideo ? 'Video Call' : 'Audio Call'} •{' '}
                            {secs > 0 ? formatCallTimer(secs) : String(call.status || 'logged')}
                          </Text>
                        </View>
                        <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                          {formatDate(call.createdAt)}
                        </Text>
                      </View>
                    );
                  })}
                </ScrollView>
              </>
            ) : null}

            <AppButton title="Close" variant="outline" onPress={onCloseContextModal} />
          </View>
        </View>
      </Modal>

      <Modal
        visible={Boolean(lightboxImageUrl)}
        transparent
        animationType="fade"
        onRequestClose={onCloseLightbox}
      >
        <Pressable style={styles.lightbox} onPress={onCloseLightbox}>
          {lightboxImageUrl ? (
            <>
              <Image
                source={{ uri: lightboxImageUrl }}
                style={{ width: '92%', height: '75%' }}
                resizeMode="contain"
              />
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  shareOrDownloadAttachment(lightboxImageUrl, 'OverThink-Image.jpg');
                }}
                style={styles.lightboxShareBtn}
              >
                <Share2 size={16} color="#020617" />
                <Text style={styles.lightboxShareText}>Share / Save Image</Text>
              </Pressable>
            </>
          ) : null}
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.65)',
    justifyContent: 'center',
    padding: 20,
  },
  actionSheet: {
    borderRadius: RADII.xxl,
    borderWidth: 1,
    padding: 18,
    gap: 10,
  },
  compactPopup: {
    width: '74%',
    maxWidth: 264,
    alignSelf: 'center',
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 8,
    gap: 1,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 10,
  },
  sheetTitle: { fontSize: 16, fontWeight: '900', marginBottom: 4 },
  emojiBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: RADII.lg,
    borderWidth: 1,
    marginBottom: 4,
  },
  emojiBtn: { padding: 3 },
  popupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  popupLabel: { fontSize: 13.5, fontWeight: '600' },
  popupDivider: {
    height: 1,
    marginVertical: 3,
    marginHorizontal: 6,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  sheetLabel: { fontSize: 14, fontWeight: '700' },
  lightbox: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  lightboxShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#5EEAD4',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  lightboxShareText: {
    color: '#020617',
    fontSize: 13.5,
    fontWeight: '800',
  },
});
