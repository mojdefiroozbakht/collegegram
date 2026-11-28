import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import AppShell from '../components/layout/AppShell';
import ChatThread from '../components/chat/ChatThread';
import ConversationList from '../components/chat/ConversationList';
import { DesktopNoConversationSelected } from '../components/chat/EmptyStates';
import NewMessageDialog from '../components/chat/NewMessageDialog';
import { useConversations } from '../hooks/useConversations';
import { useThread } from '../hooks/useThread';

export default function ChatPage() {
  const navigate = useNavigate();
  const { conversationId } = useParams();
  const parsedId = conversationId ? Number(conversationId) : null;
  const activeId = parsedId !== null && Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;

  const [searchQuery, setSearchQuery] = useState('');
  const [newMessageOpen, setNewMessageOpen] = useState(false);

  const inbox = useConversations(searchQuery);

  const handleSelectConversation = useCallback(
    (id: number) => {
      inbox.markConversationReadLocally(id);
      navigate(`/messages/${id}`);
    },
    [inbox, navigate],
  );

  const thread = useThread(
    activeId,
    inbox.markConversationReadLocally,
    inbox.bumpConversation,
  );

  return (
    <AppShell variant="chat" hideMobileDock={activeId !== null}>
      <div className="flex h-[100dvh] w-full overflow-hidden bg-surface lg:h-[calc(100dvh-32px)] lg:rounded-shell lg:border lg:border-outline-variant">
        <div className={activeId !== null ? 'hidden h-full lg:flex' : 'flex h-full w-full lg:w-auto'}>
          <ConversationList
            items={inbox.items}
            status={inbox.status}
            activeId={activeId}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelect={handleSelectConversation}
            onOpenNewMessage={() => setNewMessageOpen(true)}
            hasMore={inbox.hasMore}
            loadingMore={inbox.loadingMore}
            sentinelRef={inbox.sentinelRef}
            onRetry={inbox.retry}
          />
        </div>

        <div className={activeId === null ? 'hidden h-full flex-1 lg:flex' : 'flex h-full flex-1'}>
          {activeId === null ? (
            <DesktopNoConversationSelected />
          ) : (
            <ChatThread
              conversation={thread.conversation}
              messages={thread.messages}
              status={thread.status}
              hasMoreOlder={thread.hasMoreOlder}
              loadingOlder={thread.loadingOlder}
              peerReadUpToId={thread.peerReadUpToId}
              onLoadOlder={thread.loadOlder}
              onSendText={(text) => void thread.sendText(text)}
              onSendImage={(file) => void thread.sendImage(file)}
              onRetryMessage={thread.retryMessage}
              onRetryThread={thread.retry}
            />
          )}
        </div>
      </div>

      <NewMessageDialog
        open={newMessageOpen}
        onOpenChange={setNewMessageOpen}
        onOpened={(id) => navigate(`/messages/${id}`)}
      />
    </AppShell>
  );
}
