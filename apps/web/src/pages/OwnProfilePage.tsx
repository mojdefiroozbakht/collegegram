
// import AppShell from '../components/layout/AppShell';
// import OwnProfile from '../components/ui/OwnProfile';
// import ProfileSkeleton from '../components/ui/ProfileSkeleton';
// import { useAuth } from '../context/auth';

// export default function OwnProfilePage() {
//   const { user, loading } = useAuth();
//   console.log('Profile loading:', loading);
//   return (
//     <AppShell>
//       {loading ? (
//         <ProfileSkeleton />
//       ) : (
//         <OwnProfile
//           username={user?.username}
//           fullName={user?.displayName ?? undefined}
//           avatarUrl={user?.avatarUrl ?? undefined}
//           bio={user?.bio ?? undefined}
//         />
//       )}
//     </AppShell>
//   );
// }


// import { useEffect, useState } from 'react';

// import AppShell from '../components/layout/AppShell';
// import OwnProfile from '../components/ui/OwnProfile';
// import ProfileSkeleton from '../components/ui/ProfileSkeleton';
// import { api } from '../lib/apiClient';

// type Profile = {
//   id: number;
//   username: string;
//   displayName: string | null;
//   avatarUrl: string | null;
//   bio: string | null;
//   website: string | null;
//   postsCount: number;
// };

// export default function OwnProfilePage() {
//   const [profile, setProfile] = useState<Profile | null>(null);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState<string | null>(null);

//   useEffect(() => {
//     let cancelled = false;

//     async function fetchProfile() {
//       try {
//         const data = await api<{ profile: Profile }>('/profile/me');

//         if (!cancelled) {
//           setProfile(data.profile);
//         }
//       } catch {
//         if (!cancelled) {
//           setError('دریافت اطلاعات پروفایل با مشکل مواجه شد.');
//         }
//       } finally {
//         if (!cancelled) {
//           setLoading(false);
//         }
//       }
//     }

//     fetchProfile();

//     return () => {
//       cancelled = true;
//     };
//   }, []);

//   return (
//     <AppShell>
//       {loading ? (
//         <ProfileSkeleton />
//       ) : error ? (
//         <p className="p-8 text-center text-red-600">{error}</p>
//       ) : profile ? (
//         <OwnProfile
//           username={profile.username}
//           fullName={profile.displayName ?? undefined}
//           avatarUrl={profile.avatarUrl ?? undefined}
//           bio={profile.bio ?? undefined}
//           postsCount={profile.postsCount}
//         />
//       ) : null}
//     </AppShell>
//   );
// }





import { useEffect, useState } from 'react';

import AppShell from '../components/layout/AppShell';
import OwnProfile from '../components/ui/OwnProfile';
import ProfileSkeleton from '../components/ui/ProfileSkeleton';
import { api } from '../lib/apiClient';
import PostGrid from '../components/ui/PostGrid';
import SavedPosts from '../components/profile/SavedPosts';
import { useCreatePost } from '../context/createPost';
import FollowListModal from '../components/social/FollowListModal';
import { fetchUserProfile, type FollowListKind } from '../lib/users';

export type Profile = {
  id: number;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  website: string | null;
  postsCount: number;
};

export default function OwnProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { openCreate, postsVersion } = useCreatePost();
  const [counts, setCounts] = useState({ followersCount: 0, followingCount: 0 });
  const [countsKey, setCountsKey] = useState(0);
  const [listKind, setListKind] = useState<FollowListKind | null>(null);
  const username = profile?.username;

  useEffect(() => {
    if (!username) return;
    let cancelled = false;

    fetchUserProfile(username)
      .then((result) => {
        if (cancelled) return;
        setCounts({ followersCount: result.user.followersCount, followingCount: result.user.followingCount });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [username, countsKey]);

  useEffect(() => {
    let cancelled = false;

    async function fetchProfile() {
      try {
        const data = await api<{ profile: Profile }>('/profile/me');

        if (!cancelled) {
          setProfile(data.profile);
        }
      } catch {
        if (!cancelled) {
          setError('دریافت اطلاعات پروفایل با مشکل مواجه شد.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchProfile();

    return () => {
      cancelled = true;
    };
  }, [postsVersion]);

  function handleProfileUpdate(updatedProfile: Profile) {
    setProfile(updatedProfile);
  }

  return (
    <AppShell>
      {loading ? (
        <ProfileSkeleton />
      ) : error ? (
        <p className="p-8 text-center text-red-600">{error}</p>
      ) : profile ? (
        <OwnProfile
          username={profile.username}
          fullName={profile.displayName ?? undefined}
          avatarUrl={profile.avatarUrl ?? undefined}
          bio={profile.bio ?? undefined}
          postsCount={profile.postsCount}
          followersCount={counts.followersCount}
          followingCount={counts.followingCount}
          onOpenList={setListKind}
          onProfileUpdate={handleProfileUpdate}
          postsPanel={<PostGrid onCreate={openCreate} />}
          savedPanel={<SavedPosts />}
        />
      ) : null}

      {profile && listKind && (
        <FollowListModal
          open
          onClose={() => {
            setListKind(null);
            setCountsKey((key) => key + 1);
          }}
          username={profile.username}
          kind={listKind}
          onChanged={() => setCountsKey((key) => key + 1)}
        />
      )}
    </AppShell>
  );
}
