"use strict";

// Synthetic records. Source links point to official navigation, not the sample records.
const SAMPLE_CATALOG = {
    "version": 1,
    "sources": {
        "welfare": {"name":"복지로","agency":"보건복지부 · 한국사회보장정보원","url":"https://www.bokjiro.go.kr/"},
        "jobs": {"name":"고용24","agency":"고용노동부 · 한국고용정보원","url":"https://www.work24.go.kr/cm/main.do"},
        "startup": {"name":"K-Startup","agency":"중소벤처기업부 · 창업진흥원","url":"https://www.k-startup.go.kr/"},
        "housing": {"name":"마이홈포털","agency":"국토교통부 · 한국토지주택공사","url":"https://www.myhome.go.kr/hws/portal/sch/selectRsdtRcritNtcView.do"}
    },
    "categories": {
        "welfare": {"name":"복지","description":"생활비·돌봄 지원"},
        "jobs": {"name":"일자리","description":"취업·직업훈련"},
        "startup": {"name":"창업","description":"사업화·멘토링"},
        "housing": {"name":"주거","description":"임대주택·주거비"}
    },
    "ageGroups": {"teen":"18세 이하","young":"19–34세","adult":"35–64세","senior":"65세 이상"},
    "factValues": {
        "region": ["서울", "경기", "인천", "부산", "대전", "광주", "기타"],
        "employment": ["seeking", "working"],
        "business": ["unregistered", "registered", "closed"],
        "income_asset": ["within", "over"],
        "home_ownership": ["none", "own"]
    },
    "programs": [
        {"id":"living-cost","category":"welfare","title":"생활비·공과금 지원","description":"갑작스러운 지출로 생활이 어려울 때 확인할 수 있는 생계 지원 예시예요.","regions":[],"ages":[],"checks":[{"text":"가구 소득과 재산","kind":"rule","facts":["income_asset"]},{"text":"위기 사유와 증빙 서류","kind":"manual","facts":[]}],"tags":["생활비","공과금","긴급"],"rules":[{"fact":"income_asset","values":["within"]}],"rule_source":{"rule_version":"synthetic-v1","basis":"시연용으로 만든 조건입니다.","source_url":null,"checked_at":null,"valid_until":null}},
        {"id":"youth-training","category":"jobs","title":"청년 직업훈련 지원","description":"취업을 준비하면서 직무 교육을 받고 싶은 청년을 위한 훈련 지원 예시예요.","regions":[],"ages":["young"],"checks":[{"text":"구직 등록 또는 재직 상태","kind":"manual","facts":[]},{"text":"훈련 과정별 신청 기간과 참여 요건","kind":"manual","facts":[]}],"tags":["직업훈련","청년","취업"],"rules":[],"rule_source":{"rule_version":"synthetic-v1","basis":"시연용으로 만든 조건입니다.","source_url":null,"checked_at":null,"valid_until":null}},
        {"id":"idea-mentoring","category":"startup","title":"예비창업 사업화·멘토링","description":"아이디어를 사업계획으로 구체화하는 데 필요한 멘토링과 사업화 지원 예시예요.","regions":["서울","경기","인천"],"ages":[],"checks":[{"text":"사업자등록 여부와 창업 단계","kind":"mixed","facts":["business"]},{"text":"사업계획서 및 공고별 지원 조건","kind":"manual","facts":[]}],"tags":["멘토링","사업화","예비창업"],"rules":[{"fact":"business","values":["unregistered","closed"]}],"rule_source":{"rule_version":"synthetic-v1","basis":"시연용으로 만든 조건입니다.","source_url":null,"checked_at":null,"valid_until":null}},
        {"id":"youth-rental","category":"housing","title":"청년 공공임대주택","description":"통학이나 출퇴근을 위한 장기 거주지를 찾을 때 살펴볼 수 있는 공공임대 예시예요.","regions":["서울","경기","인천","부산","대전","광주"],"ages":["young"],"checks":[{"text":"무주택 여부 및 가구 소득·자산","kind":"rule","facts":["home_ownership","income_asset"]},{"text":"모집공고의 지역 요건과 접수 일정","kind":"mixed","facts":["region"]}],"tags":["임대주택","청년","공공임대"],"rules":[{"fact":"home_ownership","values":["none"]},{"fact":"income_asset","values":["within"]}],"rule_source":{"rule_version":"synthetic-v1","basis":"시연용으로 만든 조건입니다.","source_url":null,"checked_at":null,"valid_until":null}},
        {"id":"family-care","category":"welfare","title":"가족 돌봄 서비스","description":"돌봄이 필요한 가족을 위해 지역에서 이용 가능한 서비스를 살펴보는 예시예요.","regions":["경기","부산","광주"],"ages":[],"checks":[{"text":"돌봄이 필요한 가족의 상황","kind":"manual","facts":[]},{"text":"거주지별 제공 기관과 본인 부담","kind":"mixed","facts":["region"]}],"tags":["가족","돌봄"],"rules":[],"rule_source":{"rule_version":"synthetic-v1","basis":"시연용으로 만든 조건입니다.","source_url":null,"checked_at":null,"valid_until":null}},
        {"id":"career-return","category":"jobs","title":"중장년 재취업 상담","description":"경력을 정리하고 다음 일자리를 찾을 때 받을 수 있는 상담 지원 예시예요.","regions":["서울","부산","대전"],"ages":["adult"],"checks":[{"text":"상담 기관 이용 요건","kind":"manual","facts":[]},{"text":"구직 희망 분야와 상담 가능 일정","kind":"manual","facts":[]}],"tags":["재취업","중장년","경력"],"rules":[{"fact":"employment","values":["seeking"]}],"rule_source":{"rule_version":"synthetic-v1","basis":"시연용으로 만든 조건입니다.","source_url":null,"checked_at":null,"valid_until":null}},
        {"id":"business-coaching","category":"startup","title":"소상공인 경영 상담","description":"사업을 운영하며 홍보, 매출 관리, 경영 개선을 고민할 때의 상담 지원 예시예요.","regions":[],"ages":[],"checks":[{"text":"사업장 소재지와 영업 현황","kind":"mixed","facts":["business"]},{"text":"공고별 제외 업종과 중복 지원 조건","kind":"manual","facts":[]}],"tags":["소상공인","경영","상담"],"rules":[{"fact":"business","values":["registered"]}],"rule_source":{"rule_version":"synthetic-v1","basis":"시연용으로 만든 조건입니다.","source_url":null,"checked_at":null,"valid_until":null}},
        {"id":"rent-cost","category":"housing","title":"월세 부담 완화","description":"매달 내는 임차료 부담을 줄이는 지원을 살펴볼 때 참고할 수 있는 예시예요.","regions":[],"ages":[],"checks":[{"text":"임대차계약과 월세 납부 증빙","kind":"manual","facts":[]},{"text":"소득·자산 및 다른 주거 지원 이용 여부","kind":"mixed","facts":["income_asset"]}],"tags":["월세","주거비","임대료"],"rules":[{"fact":"income_asset","values":["within"]}],"rule_source":{"rule_version":"synthetic-v1","basis":"시연용으로 만든 조건입니다.","source_url":null,"checked_at":null,"valid_until":null}},
        {"id":"senior-support","category":"welfare","title":"어르신 생활 지원","description":"일상생활이나 사회활동에 도움이 필요한 어르신을 위한 지역 지원 예시예요.","regions":[],"ages":["senior"],"checks":[{"text":"서비스별 이용 대상","kind":"mixed","facts":["age"]},{"text":"지역 제공 기관과 기존 이용 서비스","kind":"manual","facts":[]}],"tags":["어르신","일상","생활지원"],"rules":[],"rule_source":{"rule_version":"synthetic-v1","basis":"시연용으로 만든 조건입니다.","source_url":null,"checked_at":null,"valid_until":null}},
        {"id":"job-coaching","category":"jobs","title":"구직 상담과 일자리 연계","description":"취업 준비 단계에서 상담과 공고 안내를 함께 확인할 수 있는 예시예요.","regions":[],"ages":["young","adult","senior"],"checks":[{"text":"지역 상담 창구와 예약 일정","kind":"manual","facts":[]},{"text":"공고별 지원 조건과 채용 상황","kind":"manual","facts":[]}],"tags":["일자리","구직","상담"],"rules":[{"fact":"employment","values":["seeking"]}],"rule_source":{"rule_version":"synthetic-v1","basis":"시연용으로 만든 조건입니다.","source_url":null,"checked_at":null,"valid_until":null}},
        {"id":"startup-space","category":"startup","title":"창업 공간과 입주 지원","description":"업무 공간이 필요한 초기 팀이 입주 프로그램을 탐색할 때 볼 수 있는 예시예요.","regions":["부산","대전","광주"],"ages":[],"checks":[{"text":"창업 연차와 입주 가능 지역","kind":"mixed","facts":["region"]},{"text":"입주 기간, 비용 및 공고별 제출 자료","kind":"manual","facts":[]}],"tags":["창업공간","입주","초기창업"],"rules":[{"fact":"business","values":["registered"]}],"rule_source":{"rule_version":"synthetic-v1","basis":"시연용으로 만든 조건입니다.","source_url":null,"checked_at":null,"valid_until":null}},
        {"id":"housing-guide","category":"housing","title":"지역 주거 상담","description":"임대주택이나 주거비 제도 중 무엇을 확인해야 할지 정리하는 상담 예시예요.","regions":[],"ages":[],"checks":[{"text":"상담 가능 기관과 운영 시간","kind":"manual","facts":[]},{"text":"임차·이사 등 상담 목적에 필요한 자료","kind":"manual","facts":[]}],"tags":["주거상담","이사","임대주택"],"rules":[],"unrestricted":true,"rule_source":{"rule_version":"synthetic-v1","basis":"시연용으로 만든 조건입니다.","source_url":null,"checked_at":null,"valid_until":null}}
    ]
};

const SAMPLE_SOURCES = SAMPLE_CATALOG.sources;
const SAMPLE_CATEGORIES = SAMPLE_CATALOG.categories;
const AGE_GROUPS = SAMPLE_CATALOG.ageGroups;
const SAMPLE_PROGRAMS = SAMPLE_CATALOG.programs;
