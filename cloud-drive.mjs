const GOOGLE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const API = 'https://www.googleapis.com/drive/v3/';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const FIELDS = 'id,name,size,createdTime,appProperties';
let identityScript;

export function loadGoogleIdentity() {
 if (globalThis.google?.accounts?.oauth2) return Promise.resolve(globalThis.google.accounts.oauth2);
 return identityScript ??= new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = 'https://accounts.google.com/gsi/client';
  script.async = true;
  script.onload = () => {
   const oauth = globalThis.google?.accounts?.oauth2;
   if (oauth) resolve(oauth);
   else reject(Error('Google sign-in could not load.'));
  };
  script.onerror = () => reject(Error('Google sign-in could not load.'));
  document.head.append(script);
 }).catch(error => { identityScript = null; throw error; });
}

export function connectGoogleDrive(oauth, clientId) {
 return new Promise((resolve, reject) => {
  const client = oauth.initTokenClient({
   client_id: clientId,
   scope: GOOGLE_SCOPE,
   include_granted_scopes: false,
   callback(response) {
    if (response.error || !response.access_token || !oauth.hasGrantedAllScopes(response, GOOGLE_SCOPE)) {
     reject(Error('Allow access to the app’s private Drive storage to connect.'));
     return;
    }
    resolve({accessToken: response.access_token, expiresAt: Date.now() + Number(response.expires_in) * 1000});
   },
   error_callback: ({type}) => reject(Error(type === 'popup_closed' ? 'Google sign-in was closed.' : 'Allow the Google sign-in popup and try again.')),
  });
  client.requestAccessToken({prompt: 'select_account'});
 });
}

export function createCloudDrive(accessToken, fetcher = fetch) {
 async function request(url, options = {}) {
  const response = await fetcher(url, {
   ...options, credentials: 'omit', redirect: 'error', cache: 'no-store',
   headers: {...options.headers, Authorization: 'Bearer ' + accessToken},
  });
  if (!response.ok) {
   const message = response.status === 401 ? 'Drive access expired. Reconnect to continue.'
    : response.status === 403 ? 'Drive denied the request. Check app permissions and available storage.'
    : 'Drive returned HTTP ' + response.status + '. Try again.';
   const error = Error(message);
   error.status = response.status;
   throw error;
  }
  return response;
 }

 return {
  async account() {
   const response = await request(API + 'about?fields=user(displayName,permissionId)');
   const {user} = await response.json();
   if (!user?.permissionId) throw Error('Drive did not identify the connected account.');
   return user;
  },
  async list(kind) {
   if (!['saves', 'rom'].includes(kind)) throw Error('Unknown cloud backup type.');
   const query = new URLSearchParams({
    spaces: 'appDataFolder',
    q: `trashed = false and appProperties has { key='sonicJammed' and value='${kind}-v1' }`,
    fields: 'nextPageToken,files(' + FIELDS + ')',
    pageSize: '100',
    orderBy: 'createdTime desc',
   });
   const files = [];
   let page;
   do {
    const response = await request(API + 'files?' + query);
    page = await response.json();
    files.push(...(page.files ?? []));
    if (page.nextPageToken) query.set('pageToken', page.nextPageToken);
   } while (page.nextPageToken);
   return files;
  },
  async put(name, appProperties, blob) {
   const metadata = {name, appProperties, parents: ['appDataFolder']};
   const init = await request(UPLOAD + '?uploadType=resumable&fields=' + FIELDS, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', 'X-Upload-Content-Type': blob.type, 'X-Upload-Content-Length': String(blob.size)},
    body: JSON.stringify(metadata),
   });
   const location = init.headers.get('Location');
   const upload = location && new URL(location, UPLOAD);
   if (!upload || upload.origin !== new URL(UPLOAD).origin || upload.pathname !== new URL(UPLOAD).pathname) {
    throw Error('Drive did not return a valid upload session.');
   }
   const response = await request(upload.href, {method: 'PUT', headers: {'Content-Type': blob.type}, body: blob});
   return response.json();
  },
  async download(file, maxBytes) {
   const size = Number(file.size);
   if (!Number.isSafeInteger(size) || size < 1 || size > maxBytes) throw Error('This cloud backup has an unsupported size.');
   const response = await request(API + 'files/' + encodeURIComponent(file.id) + '?alt=media');
   const blob = await response.blob();
   if (blob.size !== size) throw Error('Drive returned an incomplete backup.');
   return blob;
  },
  async remove(file) {
   await request(API + 'files/' + encodeURIComponent(file.id), {method: 'DELETE'});
  },
 };
}
