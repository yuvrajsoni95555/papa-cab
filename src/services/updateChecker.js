export const APP_VERSION = '1.4.0';
const REPO = 'yuvrajsoni95555/papa-cab';

export function compareVersions(a, b) {
  const pa = String(a || '0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export async function checkLatestGithubRelease() {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      signal: controller.signal,
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const latestTag = data.tag_name || '';
    if (!latestTag || compareVersions(latestTag, APP_VERSION) <= 0) {
      return { hasUpdate: false, currentVersion: APP_VERSION, latestVersion: latestTag || APP_VERSION };
    }
    const apkAsset = (data.assets || []).find((a) => a.name?.endsWith('.apk'));
    return {
      hasUpdate: true,
      currentVersion: APP_VERSION,
      latestVersion: latestTag,
      notes: data.body || 'Naye features aur improvements available hain.',
      downloadUrl: apkAsset?.browser_download_url || data.html_url,
      releaseUrl: data.html_url,
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}
