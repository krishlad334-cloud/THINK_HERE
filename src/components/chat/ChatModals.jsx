import React from 'react';
import ForwardMessageModal from './ForwardMessageModal';
import MessageInfoModal from './MessageInfoModal';
import ImageLightboxModal from './ImageLightboxModal';

/**
 * Shared modal bundle for chat threads (forward message, delivery/reaction info, image lightbox).
 */
export default function ChatModals({
  forwardingMsg,
  conversations,
  activeUser,
  onForward,
  onCloseForward,
  infoMsg,
  onCloseInfo,
  lightboxImage,
  onCloseLightbox,
}) {
  return (
    <>
      <ForwardMessageModal
        isOpen={Boolean(forwardingMsg)}
        message={forwardingMsg}
        conversations={conversations}
        activeUser={activeUser}
        onForward={onForward}
        onClose={onCloseForward}
      />

      <MessageInfoModal
        message={infoMsg}
        isMine={Boolean(
          infoMsg?.senderId && activeUser?.id && String(infoMsg.senderId) === String(activeUser.id)
        )}
        onClose={onCloseInfo}
      />

      <ImageLightboxModal
        image={lightboxImage}
        onClose={onCloseLightbox}
      />
    </>
  );
}
