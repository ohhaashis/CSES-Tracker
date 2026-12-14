import { Share2 } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { copyText, profileUrl } from '../lib/share';

/** Copies the public profile link (/u/<handle>) to the clipboard. */
export function ShareButton({
  handle,
  isPublic,
  label = 'Share',
  className = 'btn-secondary',
}: {
  handle: string;
  isPublic: boolean;
  label?: string;
  className?: string;
}) {
  const toast = useToast();
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await copyText(profileUrl(handle));
          toast.show(
            isPublic
              ? 'Profile link copied!'
              : 'Link copied, but your profile is private. Make it public on the Profile page.',
            isPublic ? 'success' : 'info',
          );
        } catch {
          toast.show("Couldn't copy the link.", 'error');
        }
      }}
    >
      <Share2 className="h-4 w-4" aria-hidden />
      {label}
    </button>
  );
}
