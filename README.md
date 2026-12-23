# 내다부기 · 연결 지도 테스트

[GitHub Codespaces에서 열기](https://codespaces.new/Hansung-E-Advisior/naedabugi-map) · [실행본 받기](https://github.com/Hansung-E-Advisior/naedabugi-map/releases/latest)

한성대 전공 62개, 교과목명 458개, 진로 예시 199개를 한 화면에 연결한 테스트용 웹앱입니다. [기존 본체](https://github.com/Hansung-E-Advisior/naedabugi-app)와 독립적으로 실행됩니다.

## 실행 파일

[지도 HTML 다운로드](https://github.com/Hansung-E-Advisior/naedabugi-map/releases/download/v1.0.0/naedabugi-map.html) 후 브라우저에서 열어 보세요.

![연결 지도](preview.png)

## 테스트 메모

‘AI 엔지니어’를 검색하고 ‘선택 주변만 보기’를 누르면 빅데이터트랙과 SW융합학과에 연결된 수업을 비교할 수 있습니다. 관심 전공과 탐색 기록은 새로고침하면 초기화됩니다.

가이드북에서 같은 유형의 이름이 일치하는 항목을 묶었습니다. 전공 간 연결 169개, 전공과 교과목 482개, 전공과 진로 221개로 총 872개입니다. 교과목과 진로는 전공을 통해 연결됩니다. 특정 직업의 필수 수업이나 공식 학점 인정 관계를 뜻하지 않습니다.

## 독립 빌드

Python 3과 Node.js 환경에서 `python3 build.py`를 실행하세요. 이 저장소의 `data/`와 `careers.txt`를 읽고 `layout.cjs`로 배치한 뒤 단일 HTML을 생성합니다. 본체의 데이터가 변경되어도 실험판에는 자동 반영되지 않습니다.

## 브라우저에서 개발용 미리보기

Codespaces를 사용할 수 있는 계정에서는 위 링크에서 환경을 시작하면 미리보기 서버가 실행됩니다. 화면이 열리지 않으면 **Ports** 탭에서 8081번을 여세요. 이용 가능 여부와 사용량은 GitHub 계정 및 조직 설정에 따릅니다.

로컬에서는 이 저장소의 최상위 폴더에서 `python3 serve.py`를 실행하고 [미리보기](http://localhost:8081/)를 열 수 있습니다.

[분리 전 통합 보관본](https://github.com/Hansung-E-Advisior/naedabugi/tree/57b2b6f33b16e69a84f4a240ed4c1201f752cd0c)
