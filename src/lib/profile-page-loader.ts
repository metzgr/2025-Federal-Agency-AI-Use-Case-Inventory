let profilePageModule: ReturnType<typeof importProfilePage> | undefined;

function importProfilePage() {
  return import("@/pages/ProfilePage");
}

export function loadProfilePage() {
  profilePageModule ??= importProfilePage().catch((error: unknown) => {
    profilePageModule = undefined;
    throw error;
  });
  return profilePageModule;
}

/** Start compiling the profile route before a likely catalog navigation. */
export function preloadProfilePage(): void {
  void loadProfilePage().catch(() => {
    // Navigation can retry the cleared loader; speculative preloads should not
    // surface an unhandled rejection.
  });
}
