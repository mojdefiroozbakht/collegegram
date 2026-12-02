import { useEffect } from 'react';
import { useToast } from '../components/ui/Toast';
import ShareResultView from '../components/share/ShareResultView';

export default function ShareLinkCopiedPage() {
  const { showToast } = useToast();

  useEffect(() => {
    showToast('لینک پست کپی شد.', undefined, { icon: 'copy' });
  }, [showToast]);

  return <ShareResultView />;
}
