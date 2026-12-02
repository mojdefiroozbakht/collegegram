import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useToast } from '../components/ui/Toast';
import ShareResultView from '../components/share/ShareResultView';
import { openConversation } from '../lib/chat';

export default function ShareSendPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    showToast(
      'پست برای سارا فرستاده شد.',
      {
        label: (
          <>
            <span className="hidden lg:inline">دیدن گفت‌وگو</span>
            <span className="lg:hidden">دیدن</span>
          </>
        ),
        onClick: () => {
          void openConversation('sara')
            .then((conversation) => navigate(`/messages/${conversation.id}`))
            .catch(() => navigate('/messages'));
        },
      },
      { icon: 'send', widthClassName: 'w-[247px] lg:w-[293px]' },
    );
  }, [showToast, navigate]);

  return <ShareResultView />;
}
