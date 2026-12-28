# CRM Team Kinh Doanh (Có đăng nhập riêng tư)

## 1. Cấu hình Firebase
1. Tạo project mới trên [Firebase Console](https://console.firebase.google.com/) (hoặc dùng project sẵn có).
2. Vào **Project Settings → Your apps → Web**, copy `firebaseConfig` dán vào đầu file `app.js`.
3. Vào **Authentication → Sign-in method** → bật **Email/Password**.
4. Vào **Authentication → Users → Add user** để tạo tài khoản riêng cho từng thành viên (Sĩ, Vân, Đạt, Anh Tú).
5. Vào **Authentication → Settings → Authorized domains** → thêm domain GitHub Pages (ví dụ `tiensing.github.io`).
6. Vào **Firestore Database → Rules** → dán rules bên dưới rồi bấm **Publish**:

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /team_deals/{docId} {
      function isAdmin() {
        return request.auth != null &&
          request.auth.token.email in ["anhtu@domain.com"];
      }
      allow read, update, delete: if request.auth != null &&
        (resource.data.ownerUid == request.auth.uid || isAdmin());
      allow create: if request.auth != null &&
        request.resource.data.ownerUid == request.auth.uid;
    }
  }
}