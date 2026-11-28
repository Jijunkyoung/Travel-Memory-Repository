# 여행수첩 회원 서비스 연결

1. 여행수첩 전용 Supabase 프로젝트의 SQL Editor에서 accounts.sql을 실행합니다.
2. Authentication의 Email 가입과 확인 메일을 설정하고 Site URL 및 Redirect URLs에 실제 배포 주소를 등록합니다.
3. Google 로그인을 사용할 경우 Supabase의 Google provider에 OAuth 자격 증명을 설정합니다. Google 측에는 Supabase 콘솔에 표시되는 callback URL을 등록합니다.
4. account-config.js에 해당 프로젝트의 URL과 브라우저용 publishable key를 설정합니다. 서버용 키는 넣지 않습니다.
5. 두 테스트 계정으로 가입, 로그아웃, 기기 일정 가져오기와 원격 데이터 분리를 확인합니다. 다른 기기에서 동일 계정으로 로그인해 저장본을 확인합니다.

회원 일정 편집 결과는 ‘여행 일정 저장’에서 동기화합니다. 비회원 기록은 기존 브라우저 저장소에 유지하며 ‘기기 일정 가져오기’로 명시적으로 복사합니다. 사진은 현재 일정에 포함된 축소본이며 Google Drive 원본 업로드는 별도 개발 항목입니다.

## 원본 사진 보관
Google Cloud 프로젝트에서 Google Drive API 및 웹 OAuth 클라이언트를 설정하고 승인된 JavaScript 원본에 https://jijunkyoung.github.io 를 등록합니다. 공개 웹 클라이언트 ID를 account-config.js의 driveClientId에 입력합니다. 서비스 비밀키는 사용하지 않습니다. 일정에서 사진 원본 보관 설정을 열고 Google Drive 연결에 동의한 뒤, 해당 장소의 Drive 원본 사진에서 파일을 선택해 업로드합니다. 회원 모드에서는 업로드 후 여행 일정 저장을 눌러 파일 참조를 동기화합니다.
