# 지도 공방 구조
- index.html : 화면, 색칠, 그리기 채점 전부
- data.json : 지도 모양 (M=색칠 지도, S=그리기 문제)

## 데이터 흐름
data.json 읽기 → 색칠/그리기 → 기록은 그 기기 브라우저(localStorage 'yunmap')에만 저장. 서버 전송 없음.
교사·학생 연동 없음(가정용).

## 자주 고칠 곳 (index.html)
- 색연필 색: COLORS
- 점수 후하게/짜게: grade() 의 1300 (작을수록 후함)
- 점수 멘트: ui_msg()
- 그리기 나라 추가: data.json 의 S

## 주의
- 브라우저 기록을 지우거나 다른 기기에서 열면 색칠과 최고점이 안 따라옵니다.
- 행정구역은 2018년 통계청 경계 기준. 2026년 전남·광주 통합은 반영하지 않고 따로 표시.
- 출처: southkorea/southkorea-maps(통계청 자료), world-atlas(Natural Earth)
