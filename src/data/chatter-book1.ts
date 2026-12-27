export interface ChatterDayRaw {
  week: number;
  day: number;
  topic: string;
  subtitle: string;
  patterns: [number, string, string, [string, string][]][];
}

export const CHATTER_BOOK_1: ChatterDayRaw[] = [
  {
    week: 1, day: 1, topic: '상태·감정·신분 말하기', subtitle: '나와 너, 우리와 그 사람 소개하기',
    patterns: [
      [1, 'I’m ~ (나는 ~야 / 나는 ~해)', '내 이름, 기분, 상태를 말할 때 가장 먼저 꺼내는 뼈대입니다.', [
        ['I’m ready.', '나 준비됐어.'], ['I’m hungry.', '나 배고파.'], ['I’m tired.', '나 피곤해.'], ['I’m late.', '나 늦었어.'], ['I’m at home.', '나 집에 있어.'],
      ]],
      [2, 'I’m not ~ (나는 ~가 아니야 / 안 ~해)', '‘I’m’ 바로 뒤에 ‘not’만 붙여서 아니라고 말합니다.', [
        ['I’m not ready.', '나 준비 안 됐어.'], ['I’m not angry.', '나 화 안 났어.'], ['I’m not busy.', '나 안 바빠.'], ['I’m not sleepy.', '나 안 졸려.'], ['I’m not sure.', '나 잘 모르겠어.'],
      ]],
      [3, 'You’re ~ (너는 ~야 / 너는 ~해)', '눈앞에 있는 친구나 상대방의 상태를 말할 때 씁니다.', [
        ['You’re funny.', '너 웃기다.'], ['You’re right.', '네 말이 맞아.'], ['You’re kind.', '너 친절하다.'], ['You’re fast.', '너 빠르다.'], ['You’re the best.', '네가 최고야.'],
      ]],
      [4, 'He’s ~ (그는 ~야 / 그 애는 ~해)', '남자 한 명(아빠, 형, 친구 등)에 대해 말할 때 씁니다.', [
        ['He’s my brother.', '그는 내 남동생/형이야.'], ['He’s tall.', '그는 키가 커.'], ['He’s smart.', '그는 똑똑해.'], ['He’s sick today.', '그는 오늘 아파.'], ['He’s in the park.', '그는 공원에 있어.'],
      ]],
      [5, 'She’s ~ (그녀는 ~야 / 그 애는 ~해)', '여자 한 명(엄마, 언니, 친구 등)에 대해 말할 때 씁니다.', [
        ['She’s my teacher.', '그녀는 내 선생님이야.'], ['She’s cute.', '그녀는 귀여워.'], ['She’s nice.', '그녀는 착해.'], ['She’s busy now.', '그녀는 지금 바빠.'], ['She’s at school.', '그녀는 학교에 있어.'],
      ]],
      [6, 'We’re ~ (우리는 ~야 / 우리는 ~해)', '나를 포함한 여러 사람을 묶어 말할 때 씁니다.', [
        ['We’re friends.', '우리는 친구야.'], ['We’re ready.', '우리는 준비됐어.'], ['We’re late.', '우리는 늦었어.'], ['We’re happy.', '우리는 행복해.'], ['We’re in the same class.', '우리는 같은 반이야.'],
      ]],
      [7, 'Are you ~? (너 ~야? / 너 ~해?)', '‘You are’의 순서만 뒤집어 상대방에게 묻습니다.', [
        ['Are you okay?', '너 괜찮아?'], ['Are you hungry?', '너 배고파?'], ['Are you ready?', '너 준비됐어?'], ['Are you tired?', '너 피곤해?'], ['Are you sure?', '너 확실해?'],
      ]],
      [8, 'I’m so ~ (나 너무 ~해!)', '감정을 크게 강조하고 싶을 때 ‘so’를 넣어 말합니다.', [
        ['I’m so happy.', '나 너무 행복해.'], ['I’m so excited.', '나 너무 신나.'], ['I’m so sorry.', '나 너무 미안해.'], ['I’m so sleepy.', '나 너무 졸려.'], ['I’m so full.', '나 너무 배불러.'],
      ]],
    ],
  },
  {
    week: 1, day: 2, topic: '상태·감정·신분 말하기', subtitle: '사물과 날씨, 가리키며 말하기',
    patterns: [
      [9, 'It’s ~ (그것은 ~야 / (날씨·시간이) ~해)', '사물, 날씨, 시간 등을 말할 때 가장 많이 쓰는 뼈대입니다.', [
        ['It’s hot today.', '오늘 덥다.'], ['It’s fun.', '그거 재밌어.'], ['It’s mine.', '그거 내 거야.'], ['It’s easy.', '그거 쉬워.'], ['It’s ten o’clock.', '10시야.'],
      ]],
      [10, 'It’s not ~ (그것은 ~가 아니야)', '‘It’s’ 뒤에 ‘not’을 붙여 아니라고 부정합니다.', [
        ['It’s not cold.', '안 추워.'], ['It’s not fair.', '그건 불공평해.'], ['It’s not bad.', '나쁘지 않아.'], ['It’s not far.', '멀지 않아.'], ['It’s not my fault.', '내 잘못이 아니야.'],
      ]],
      [11, 'Is it ~? (그거 ~야? / ~해?)', '‘It is’의 순서를 바꿔서 궁금한 것을 물어봅니다.', [
        ['Is it true?', '그거 진짜야?'], ['Is it good?', '그거 좋아?'], ['Is it new?', '그거 새 거야?'], ['Is it raining?', '비 와?'], ['Is it heavy?', '그거 무거워?'],
      ]],
      [12, 'This is ~ (이것은 ~야 / 이 사람은 ~야)', '가까이 있는 물건 하나나 사람을 소개할 때 씁니다.', [
        ['This is my bag.', '이건 내 가방이야.'], ['This is delicious.', '이거 맛있다.'], ['This is my dog.', '얘는 내 강아지야.'], ['This is a pencil.', '이건 연필이야.'], ['This is for you.', '이건 너를 위한 거야.'],
      ]],
      [13, 'That’s ~ (저것은 ~야 / 그거 ~하네)', '멀리 있는 물건이나 방금 들은 말에 반응할 때 씁니다.', [
        ['That’s cool.', '그거 멋지다.'], ['That’s right.', '맞아.'], ['That’s my bike.', '저건 내 자전거야.'], ['That’s too bad.', '정말 아쉽네.'], ['That’s a good idea.', '그거 좋은 생각이다.'],
      ]],
      [14, 'These are ~ (이것들은 ~야)', '가까이 있는 물건이 두 개 이상일 때 씁니다.', [
        ['These are my books.', '이것들은 내 책이야.'], ['These are apples.', '이것들은 사과야.'], ['These are so cute.', '이것들 너무 귀엽다.'], ['These are new shoes.', '이건 새 신발이야.'], ['These are my friends.', '이 애들은 내 친구들이야.'],
      ]],
      [15, 'Those are ~ (저것들은 ~야)', '멀리 있는 물건이 두 개 이상일 때 씁니다.', [
        ['Those are birds.', '저것들은 새야.'], ['Those are big trees.', '저것들은 큰 나무야.'], ['Those are my toys.', '저것들은 내 장난감이야.'], ['Those are cookies.', '저것들은 쿠키야.'], ['Those are stars.', '저것들은 별이야.'],
      ]],
      [16, 'What’s this? (이거 뭐야?)', '모르는 물건을 가리키며 이름을 물어볼 때 씁니다.', [
        ['What’s this?', '이거 뭐야?'], ['What’s that?', '저거 뭐야?'], ['What’s in your bag?', '네 가방에 뭐 있어?'], ['What’s your name?', '이름이 뭐야?'], ['What’s the date today?', '오늘 며칠이야?'],
      ]],
    ],
  },
  {
    week: 2, day: 3, topic: '소유·존재·기본 행동', subtitle: '가지고 있는 것과 주변에 있는 것 말하기',
    patterns: [
      [17, 'I have ~ (나는 ~가 있어)', '가지고 있는 물건, 가족, 약속 등을 말할 때 씁니다.', [
        ['I have a cat.', '나 고양이 한 마리 있어.'], ['I have a cold.', '나 감기 걸렸어.'], ['I have homework.', '나 숙제 있어.'], ['I have a question.', '나 질문 있어.'], ['I have a pen.', '나 펜 있어.'],
      ]],
      [18, 'I don’t have ~ (나는 ~가 없어)', '가지고 있지 않다고 말할 때 ‘don’t have’를 씁니다.', [
        ['I don’t have time.', '나 시간이 없어.'], ['I don’t have money.', '나 돈이 없어.'], ['I don’t have a sister.', '나 여동생/언니 없어.'], ['I don’t have an eraser.', '나 지우개 없어.'], ['I don’t have homework today.', '나 오늘 숙제 없어.'],
      ]],
      [19, 'Do you have ~? (너 ~ 있어?)', '상대방이 무언가를 가지고 있는지 물어봅니다.', [
        ['Do you have a pet?', '너 반려동물 있어?'], ['Do you have a pen?', '너 펜 있어?'], ['Do you have a minute?', '잠깐 시간 있어?'], ['Do you have siblings?', '너 형제자매 있어?'], ['Do you have a tissue?', '너 휴지 있어?'],
      ]],
      [20, 'He has ~ (그는 ~가 있어)', '주어가 남자(He)나 여자(She) 한 명일 땐 ‘has’를 씁니다.', [
        ['He has a bike.', '그는 자전거가 있어.'], ['He has two dogs.', '그는 강아지가 두 마리 있어.'], ['She has long hair.', '그녀는 긴 머리를 가졌어.'], ['She has a nice smile.', '그녀는 미소가 예뻐.'], ['He has a big dream.', '그는 큰 꿈이 있어.'],
      ]],
      [21, 'There is ~ (~이 있어 (하나일 때))', '어떤 장소에 물건이나 사람이 하나 있다고 말합니다.', [
        ['There is a book.', '책이 한 권 있어.'], ['There is a park near here.', '여기 근처에 공원이 있어.'], ['There is a bug on the wall.', '벽에 벌레가 있어.'], ['There is a gift for you.', '너를 위한 선물이 있어.'], ['There is some water.', '물이 조금 있어.'],
      ]],
      [22, 'There are ~ (~들이 있어 (여러 개일 때))', '두 개 이상이 있을 때는 ‘There are’를 씁니다.', [
        ['There are two apples.', '사과가 두 개 있어.'], ['There are many people.', '사람이 많아.'], ['There are five birds.', '새가 다섯 마리 있어.'], ['There are some cookies.', '쿠키가 몇 개 있어.'], ['There are many books here.', '여기에 책이 많아.'],
      ]],
      [23, 'Is there ~? (~이 있어?)', '주변에 무언가가 있는지 물어볼 때 씁니다.', [
        ['Is there a restroom?', '화장실 있어요?'], ['Is there a bank near here?', '근처에 은행 있어요?'], ['Is there any milk?', '우유 좀 있어?'], ['Is there a problem?', '문제 있어?'], ['Is there a bus stop?', '버스 정류장 있어요?'],
      ]],
      [24, 'How many ~? (몇 개야? / 몇 명이야?)', '개수나 사람 수를 물어볼 때 ‘How many’를 먼저 씁니다.', [
        ['How many books?', '책이 몇 권이야?'], ['How many people?', '몇 명이야?'], ['How many dogs do you have?', '강아지 몇 마리 키워?'], ['How many apples are there?', '사과가 몇 개 있어?'], ['How many days?', '며칠이야?'],
      ]],
    ],
  },
  {
    week: 2, day: 4, topic: '소유·존재·기본 행동', subtitle: '좋아하고 싫어하고 원하는 것 말하기',
    patterns: [
      [25, 'I like ~ (나는 ~을 좋아해)', '내 취향이나 좋아하는 것을 편하게 말합니다.', [
        ['I like pizza.', '나 피자 좋아해.'], ['I like music.', '나 음악 좋아해.'], ['I like soccer.', '나 축구 좋아해.'], ['I like winter.', '나 겨울 좋아해.'], ['I like your shoes.', '너 신발 예쁘다(좋아).'],
      ]],
      [26, 'I don’t like ~ (나는 ~을 안 좋아해)', '좋아하지 않는 것을 말할 때 ‘don’t like’를 씁니다.', [
        ['I don’t like carrots.', '나 당근 안 좋아해.'], ['I don’t like spiders.', '나 거미 싫어해.'], ['I don’t like cold weather.', '나 추운 날씨 안 좋아해.'], ['I don’t like loud noise.', '나 시끄러운 소리 싫어해.'], ['I don’t like waiting.', '나 기다리는 거 안 좋아해.'],
      ]],
      [27, 'Do you like ~? (너 ~ 좋아해?)', '친구의 취향을 물어보며 대화를 시작합니다.', [
        ['Do you like dogs?', '너 강아지 좋아해?'], ['Do you like ice cream?', '너 아이스크림 좋아해?'], ['Do you like English?', '너 영어 좋아해?'], ['Do you like movies?', '너 영화 좋아해?'], ['Do you like spicy food?', '너 매운 음식 좋아해?'],
      ]],
      [28, 'I love ~ (나는 ~을 정말 좋아해)', '‘like’보다 훨씬 더 강하게 좋아할 때 씁니다.', [
        ['I love chocolate.', '나 초콜릿 정말 좋아해.'], ['I love my family.', '나 우리 가족 사랑해.'], ['I love this song.', '나 이 노래 진짜 좋아.'], ['I love weekends.', '나 주말이 너무 좋아.'], ['I love drawing.', '나 그림 그리는 거 정말 좋아해.'],
      ]],
      [29, 'I hate ~ (나는 ~을 정말 싫어해)', '아주 싫어하는 것을 강하게 표현할 때 씁니다.', [
        ['I hate bugs.', '나 벌레 진짜 싫어해.'], ['I hate waking up early.', '나 일찍 일어나는 거 너무 싫어.'], ['I hate rain.', '나 비 오는 거 싫어.'], ['I hate tests.', '나 시험 정말 싫어해.'], ['I hate traffic.', '나 차 막히는 거 싫어해.'],
      ]],
      [30, 'I want ~ (나는 ~을 원해 / ~ 갖고 싶어)', '원하는 물건이나 음식을 바로 말합니다.', [
        ['I want some water.', '나 물 좀 줘(원해).'], ['I want a new bike.', '나 새 자전거 갖고 싶어.'], ['I want a snack.', '나 간식 먹고 싶어.'], ['I want a break.', '나 좀 쉬고 싶어.'], ['I want that toy.', '나 저 장난감 갖고 싶어.'],
      ]],
      [31, 'I need ~ (나는 ~가 필요해)', '단순히 원하는 게 아니라 꼭 필요할 때 씁니다.', [
        ['I need help.', '나 도움 필요해.'], ['I need a pen.', '나 펜이 필요해.'], ['I need more time.', '나 시간이 더 필요해.'], ['I need some sleep.', '나 좀 자야겠어(잠이 필요해).'], ['I need a band-aid.', '나 반창고가 필요해.'],
      ]],
      [32, 'I know ~ (나는 ~을 알아)', '사실이나 사람을 알고 있다고 말합니다.', [
        ['I know that song.', '나 그 노래 알아.'], ['I know him.', '나 그 사람 알아.'], ['I know the answer.', '나 정답 알아.'], ['I know the way.', '나 길 알아.'], ['I know what you mean.', '무슨 말인지 알겠어.'],
      ]],
    ],
  },
  {
    week: 3, day: 5, topic: '원하는 것·할 일·능력', subtitle: '하고 싶은 일과 해야 하는 일 말하기',
    patterns: [
      [33, 'I want to ~ (나는 ~하고 싶어)', '‘to’ 뒤에 행동(동사)을 넣어 하고 싶은 일을 말합니다.', [
        ['I want to play.', '나 놀고 싶어.'], ['I want to go home.', '나 집에 가고 싶어.'], ['I want to eat pizza.', '나 피자 먹고 싶어.'], ['I want to watch TV.', '나 TV 보고 싶어.'], ['I want to sleep.', '나 자고 싶어.'],
      ]],
      [34, 'Do you want to ~? (너 ~하고 싶어?)', '상대방에게 같이 하자고 제안하거나 의향을 묻습니다.', [
        ['Do you want to play soccer?', '너 축구할래?'], ['Do you want to go?', '너 가고 싶어?'], ['Do you want to sit here?', '여기 앉을래?'], ['Do you want to try?', '한번 해볼래?'], ['Do you want to join us?', '우리랑 같이할래?'],
      ]],
      [35, 'I need to ~ (나는 ~할 필요가 있어 / ~해야 해)', '꼭 해야 하는 행동을 말할 때 씁니다.', [
        ['I need to go now.', '나 이제 가야 해.'], ['I need to study.', '나 공부해야 해.'], ['I need to wash my hands.', '나 손 씻어야 해.'], ['I need to call Mom.', '나 엄마한테 전화해야 해.'], ['I need to practice.', '나 연습해야 해.'],
      ]],
      [36, 'I have to ~ (나는 ~해야만 해)', '규칙이나 의무 때문에 해야 할 일을 말합니다.', [
        ['I have to wake up early.', '나 일찍 일어나야 해.'], ['I have to do my homework.', '나 숙제해야 해.'], ['I have to clean my room.', '나 방 청소해야 해.'], ['I have to wear a uniform.', '나 교복(유니폼) 입어야 해.'], ['I have to wait.', '나 기다려야 해.'],
      ]],
      [37, 'I don’t have to ~ (나는 ~할 필요 없어)', '안 해도 괜찮다고 말할 때 ‘don’t have to’를 씁니다.', [
        ['I don’t have to go today.', '나 오늘 안 가도 돼.'], ['I don’t have to rush.', '나 서두를 필요 없어.'], ['I don’t have to pay.', '나 돈 안 내도 돼.'], ['I don’t have to study tonight.', '나 오늘 밤엔 공부 안 해도 돼.'], ['I don’t have to wake up early.', '나 일찍 안 일어나도 돼.'],
      ]],
      [38, 'I like to ~ (나는 ~하는 걸 좋아해)', '평소에 즐겨 하는 행동을 말할 때 씁니다.', [
        ['I like to read books.', '나 책 읽는 거 좋아해.'], ['I like to swim.', '나 수영하는 거 좋아해.'], ['I like to listen to music.', '나 음악 듣는 거 좋아해.'], ['I like to draw pictures.', '나 그림 그리는 거 좋아해.'], ['I like to walk my dog.', '나 강아지 산책시키는 거 좋아해.'],
      ]],
      [39, 'I try to ~ (나는 ~하려고 노력해)', '평소에 애쓰거나 노력하는 행동을 말합니다.', [
        ['I try to be kind.', '나 친절하려고 노력해.'], ['I try to eat healthy.', '나 건강하게 먹으려고 노력해.'], ['I try to do my best.', '나 최선을 다하려고 해.'], ['I try to read every day.', '나 매일 책 읽으려고 해.'], ['I try to sleep early.', '나 일찍 자려고 노력해.'],
      ]],
      [40, 'Let’s ~ (우리 ~하자!)', '친구들과 함께 무언가를 하자고 제안합니다.', [
        ['Let’s go!', '가자!'], ['Let’s play a game.', '우리 게임하자.'], ['Let’s eat lunch.', '우리 점심 먹자.'], ['Let’s take a break.', '우리 좀 쉬자.'], ['Let’s start.', '시작하자.'],
      ]],
    ],
  },
  {
    week: 3, day: 6, topic: '원하는 것·할 일·능력', subtitle: '능력, 허락, 부탁, 조언 말하기',
    patterns: [
      [41, 'I can ~ (나는 ~할 수 있어)', '내 능력이나 할 수 있는 일을 말할 때 씁니다.', [
        ['I can swim.', '나 수영할 수 있어.'], ['I can speak English.', '나 영어 말할 수 있어.'], ['I can ride a bike.', '나 자전거 탈 수 있어.'], ['I can do it.', '나 할 수 있어.'], ['I can help you.', '나 너 도와줄 수 있어.'],
      ]],
      [42, 'I can’t ~ (나는 ~할 수 없어)', '할 수 없다고 말할 때 ‘can’t’를 씁니다.', [
        ['I can’t find my phone.', '나 휴대폰을 못 찾겠어.'], ['I can’t hear you.', '네 말이 안 들려.'], ['I can’t wait!', '너무 기대돼(못 기다리겠어)!'], ['I can’t go today.', '나 오늘 못 가.'], ['I can’t see it.', '안 보여.'],
      ]],
      [43, 'Can you ~? (너 ~해 줄 수 있어?)', '상대방에게 부탁하거나 능력을 물어봅니다.', [
        ['Can you help me?', '나 좀 도와줄 수 있어?'], ['Can you repeat that?', '다시 한번 말해줄 수 있어?'], ['Can you open the door?', '문 좀 열어줄 수 있어?'], ['Can you wait a second?', '잠깐만 기다려줄 수 있어?'], ['Can you play the piano?', '너 피아노 칠 수 있어?'],
      ]],
      [44, 'Can I ~? (내가 ~해도 돼?)', '내가 무언가를 해도 되는지 허락을 구합니다.', [
        ['Can I come in?', '들어가도 돼?'], ['Can I use your pen?', '네 펜 좀 써도 돼?'], ['Can I sit here?', '여기 앉아도 돼?'], ['Can I have some water?', '물 좀 마셔도 돼(줄래)?'], ['Can I ask a question?', '질문 하나 해도 돼?'],
      ]],
      [45, 'Could you ~? (~해 주실 수 있나요?)', '‘Can you’보다 더 공손하게 부탁할 때 씁니다.', [
        ['Could you speak slowly?', '천천히 말씀해 주실 수 있나요?'], ['Could you help me please?', '저 좀 도와주실 수 있나요?'], ['Could you pass the salt?', '소금 좀 건네주실 수 있나요?'], ['Could you close the window?', '창문 좀 닫아주실 수 있나요?'], ['Could you wait here?', '여기서 기다려 주실 수 있나요?'],
      ]],
      [46, 'May I ~? (제가 ~해도 될까요?)', '선생님이나 어른께 공손하게 허락을 구할 때 씁니다.', [
        ['May I go to the restroom?', '화장실에 가도 될까요?'], ['May I borrow this book?', '이 책 좀 빌려도 될까요?'], ['May I take a picture?', '사진 찍어도 될까요?'], ['May I come in?', '들어가도 될까요?'], ['May I help you?', '무엇을 도와드릴까요?'],
      ]],
      [47, 'I know how to ~ (나는 ~하는 법을 알아)', '어떤 기술이나 방법을 알고 있다고 말합니다.', [
        ['I know how to swim.', '나 수영하는 법 알아.'], ['I know how to cook.', '나 요리하는 법 알아.'], ['I know how to play chess.', '나 체스 둘 줄 알아.'], ['I know how to use it.', '나 이거 쓰는 법 알아.'], ['I know how to get there.', '나 거기 가는 법 알아.'],
      ]],
      [48, 'You should ~ (너 ~하는 게 좋겠어)', '상대방에게 부드럽게 조언할 때 씁니다.', [
        ['You should rest.', '너 좀 쉬는 게 좋겠어.'], ['You should eat breakfast.', '너 아침 먹는 게 좋아.'], ['You should brush your teeth.', '너 양치하는 게 좋겠어.'], ['You should be careful.', '너 조심하는 게 좋겠어.'], ['You should try this.', '너 이거 한번 먹어봐(해봐).'],
      ]],
    ],
  },
  {
    week: 4, day: 7, topic: '지금 하는 일 — 현재진행형', subtitle: '지금 하고 있는 행동과 예정 말하기',
    patterns: [
      [49, 'I’m -ing (나 지금 ~하고 있어)', '지금 이 순간에 하고 있는 일을 말할 때 씁니다.', [
        ['I’m eating dinner.', '나 저녁 먹고 있어.'], ['I’m studying English.', '나 영어 공부하고 있어.'], ['I’m watching TV.', '나 TV 보고 있어.'], ['I’m coming!', '지금 가고 있어!'], ['I’m listening.', '나 듣고 있어.'],
      ]],
      [50, 'I’m not -ing (나 ~하고 있지 않아)', '지금 그 행동을 안 하고 있다고 말합니다.', [
        ['I’m not sleeping.', '나 안 자고 있어.'], ['I’m not kidding.', '나 농담하는 거 아니야.'], ['I’m not playing games.', '나 게임 안 하고 있어.'], ['I’m not crying.', '나 안 울고 있어.'], ['I’m not going there.', '나 거기 안 가.'],
      ]],
      [51, 'Are you -ing? (너 ~하고 있어?)', '상대방이 지금 무엇을 하고 있는지 확인합니다.', [
        ['Are you studying?', '너 공부하고 있어?'], ['Are you listening to me?', '너 내 말 듣고 있어?'], ['Are you leaving now?', '너 지금 떠나니?'], ['Are you having fun?', '너 재밌게 놀고 있어?'], ['Are you joking?', '너 장난해?'],
      ]],
      [52, 'He’s -ing (그는 ~하고 있어)', '다른 사람이 지금 하고 있는 일을 설명합니다.', [
        ['He’s running.', '그는 달리고 있어.'], ['He’s sleeping now.', '그는 지금 자고 있어.'], ['She’s cooking.', '그녀는 요리하고 있어.'], ['She’s reading a book.', '그녀는 책 읽고 있어.'], ['He’s playing soccer.', '그는 축구 하고 있어.'],
      ]],
      [53, 'What are you doing? (너 뭐 하고 있어?)', '상대방의 지금 행동을 물어보는 핵심 질문입니다.', [
        ['What are you doing?', '너 뭐 해?'], ['What are you eating?', '너 뭐 먹고 있어?'], ['What are you reading?', '너 뭐 읽고 있어?'], ['What are you looking at?', '너 뭐 보고 있어?'], ['What are you making?', '너 뭐 만들고 있어?'],
      ]],
      [54, 'I’m going to ~ (나 ~할 거야 (예정))', '이미 마음먹은 계획이나 앞으로 할 일을 말합니다.', [
        ['I’m going to sleep.', '나 자러 갈 거야.'], ['I’m going to buy a book.', '나 책 살 거야.'], ['I’m going to visit my grandma.', '나 할머니 댁에 갈 거야.'], ['I’m going to study hard.', '나 열심히 공부할 거야.'], ['I’m going to eat soon.', '나 곧 밥 먹을 거야.'],
      ]],
      [55, 'Are you going to ~? (너 ~할 거야?)', '상대방의 계획을 물어볼 때 씁니다.', [
        ['Are you going to go?', '너 갈 거야?'], ['Are you going to eat?', '너 먹을 거야?'], ['Are you going to watch the game?', '너 그 경기 볼 거야?'], ['Are you going to buy it?', '너 그거 살 거야?'], ['Are you going to join us?', '너 우리랑 같이할 거야?'],
      ]],
      [56, 'I’m ready to ~ (나 ~할 준비 됐어)', '행동을 시작할 준비가 되었을 때 말합니다.', [
        ['I’m ready to go.', '나 갈 준비 됐어.'], ['I’m ready to start.', '나 시작할 준비 됐어.'], ['I’m ready to eat.', '나 먹을 준비 됐어.'], ['I’m ready to learn.', '나 배울 준비 됐어.'], ['I’m ready to play.', '나 놀 준비 됐어.'],
      ]],
    ],
  },
  {
    week: 4, day: 8, topic: '지금 하는 일 — 현재진행형', subtitle: '잘하는 것, 기다리는 것, 감정 표현',
    patterns: [
      [57, 'I’m busy -ing (나 ~하느라 바빠)', '어떤 일을 하느라 바쁘다고 말할 때 씁니다.', [
        ['I’m busy studying.', '나 공부하느라 바빠.'], ['I’m busy cleaning.', '나 청소하느라 바빠.'], ['I’m busy cooking.', '나 요리하느라 바빠.'], ['I’m busy writing.', '나 글 쓰느라 바빠.'], ['I’m busy helping Mom.', '나 엄마 돕느라 바빠.'],
      ]],
      [58, 'I’m good at ~ (나는 ~을 잘해)', '자신이 잘하는 분야나 취미를 소개합니다.', [
        ['I’m good at math.', '나 수학 잘해.'], ['I’m good at drawing.', '나 그림 잘 그려.'], ['I’m good at soccer.', '나 축구 잘해.'], ['I’m good at swimming.', '나 수영 잘해.'], ['I’m good at games.', '나 게임 잘해.'],
      ]],
      [59, 'I’m bad at ~ (나는 ~을 못해)', '서투르거나 잘 못하는 것을 솔직히 말합니다.', [
        ['I’m bad at singing.', '나 노래 못해.'], ['I’m bad at cooking.', '나 요리 못해.'], ['I’m bad at running.', '나 달리기 못해.'], ['I’m bad at waking up.', '나 일어나는 거 잘 못해.'], ['I’m bad at names.', '나 이름 잘 못 외워.'],
      ]],
      [60, 'I’m happy to ~ (나 ~해서 기뻐)', '기쁜 이유를 뒤에 행동으로 붙여 말합니다.', [
        ['I’m happy to see you.', '너 만나서 기뻐.'], ['I’m happy to help.', '도와줄 수 있어서 기뻐.'], ['I’m happy to be here.', '여기 있어서 기뻐.'], ['I’m happy to hear that.', '그 말 들으니 기쁘다.'], ['I’m happy to join you.', '함께해서 기뻐.'],
      ]],
      [61, 'I’m sorry for ~ (나 ~해서 미안해)', '사과할 이유를 뒤에 붙여서 말합니다.', [
        ['I’m sorry for being late.', '늦어서 미안해.'], ['I’m sorry for the mess.', '어질러서 미안해.'], ['I’m sorry for waiting.', '기다리게 해서 미안해.'], ['I’m sorry for that.', '그 일은 미안해.'], ['I’m sorry for yelling.', '소리 질러서 미안해.'],
      ]],
      [62, 'I’m afraid of ~ (나는 ~이 무서워)', '무섭거나 두려운 대상을 말할 때 씁니다.', [
        ['I’m afraid of dogs.', '나 강아지가 무서워.'], ['I’m afraid of the dark.', '나 어두운 게 무서워.'], ['I’m afraid of heights.', '나 높은 곳이 무서워.'], ['I’m afraid of spiders.', '나 거미가 무서워.'], ['I’m afraid of making mistakes.', '나 실수하는 게 두려워.'],
      ]],
      [63, 'I’m looking for ~ (나 ~을 찾고 있어)', '물건이나 사람을 찾고 있을 때 바로 쓰는 말입니다.', [
        ['I’m looking for my keys.', '나 열쇠 찾고 있어.'], ['I’m looking for my mom.', '나 엄마 찾고 있어.'], ['I’m looking for a pen.', '나 펜 찾고 있어.'], ['I’m looking for my phone.', '나 휴대폰 찾고 있어.'], ['I’m looking for the restroom.', '나 화장실 찾고 있어.'],
      ]],
      [64, 'I’m waiting for ~ (나 ~을 기다리고 있어)', '누군가나 버스 등을 기다릴 때 말합니다.', [
        ['I’m waiting for the bus.', '나 버스 기다리고 있어.'], ['I’m waiting for my friend.', '나 친구 기다리고 있어.'], ['I’m waiting for you.', '나 너 기다리고 있어.'], ['I’m waiting for dinner.', '나 저녁밥 기다리고 있어.'], ['I’m waiting for my turn.', '나 내 차례 기다리고 있어.'],
      ]],
    ],
  },
  {
    week: 5, day: 9, topic: '과거의 일 말하기', subtitle: '어제·지난번의 상태와 행동 말하기',
    patterns: [
      [65, 'I was ~ (나는 ~였어 / ~에 있었어)', '과거의 내 기분, 상태, 위치를 말합니다.', [
        ['I was tired.', '나 피곤했어.'], ['I was busy yesterday.', '나 어제 바빴어.'], ['I was at home.', '나 집에 있었어.'], ['I was sick.', '나 아팠어.'], ['I was surprised.', '나 깜짝 놀랐어.'],
      ]],
      [66, 'I wasn’t ~ (나는 ~가 아니었어)', '과거의 상태를 부정할 때 ‘wasn’t’를 씁니다.', [
        ['I wasn’t late.', '나 안 늦었어.'], ['I wasn’t hungry.', '나 배 안 고팠어.'], ['I wasn’t angry.', '나 화 안 났었어.'], ['I wasn’t scared.', '나 안 무서웠어.'], ['I wasn’t there.', '나 거기 없었어.'],
      ]],
      [67, 'Were you ~? (너 ~였어? / ~에 있었어?)', '상대방의 과거 상태를 물어볼 때 씁니다.', [
        ['Were you busy?', '너 바빴어?'], ['Were you tired?', '너 피곤했어?'], ['Were you at school?', '너 학교에 있었어?'], ['Were you scared?', '너 무서웠어?'], ['Were you okay?', '너 괜찮았어?'],
      ]],
      [68, 'It was ~ (그거 ~했어 / 좋았어)', '지난 일이나 영화, 음식이 어땠는지 말합니다.', [
        ['It was fun.', '그거 재밌었어.'], ['It was delicious.', '그거 맛있었어.'], ['It was cold yesterday.', '어제 추웠어.'], ['It was great!', '정말 좋았어!'], ['It was too hard.', '너무 어려웠어.'],
      ]],
      [69, 'Was it ~? (그거 ~했어?)', '지난 일이 어땠는지 상대방에게 물어봅니다.', [
        ['Was it good?', '그거 좋았어?'], ['Was it fun?', '재밌었어?'], ['Was it easy?', '쉬웠어?'], ['Was it cold?', '추웠어?'], ['Was it expensive?', '비쌌어?'],
      ]],
      [70, 'I had ~ (나는 ~가 있었어 / ~ 먹었어)', '과거에 가졌던 것, 먹었던 것을 말합니다.', [
        ['I had breakfast.', '나 아침 먹었어.'], ['I had a good time.', '나 좋은 시간 보냈어.'], ['I had a headache.', '나 머리 아팠어.'], ['I had a test today.', '나 오늘 시험 있었어.'], ['I had fun.', '나 재밌었어.'],
      ]],
      [71, 'I went to ~ (나는 ~에 갔어)', '어디에 다녀왔는지 말할 때 가장 많이 씁니다.', [
        ['I went to school.', '나 학교에 갔어.'], ['I went to the park.', '나 공원에 갔어.'], ['I went to bed early.', '나 일찍 잤어.'], ['I went to a movie.', '나 영화 보러 갔어.'], ['I went to Busan.', '나 부산에 갔어.'],
      ]],
      [72, 'I saw ~ (나는 ~을 봤어)', '어제나 아까 본 사람·물건을 말할 때 씁니다.', [
        ['I saw a dog.', '나 강아지 한 마리 봤어.'], ['I saw him yesterday.', '나 어제 그 사람 봤어.'], ['I saw that movie.', '나 그 영화 봤어.'], ['I saw a rainbow.', '나 무지개 봤어.'], ['I saw your message.', '나 네 문자 봤어.'],
      ]],
    ],
  },
  {
    week: 5, day: 10, topic: '과거의 일 말하기', subtitle: '과거 부정문과 질문하기',
    patterns: [
      [73, 'I didn’t ~ (나는 ~ 안 했어)', '과거 행동을 부정할 땐 ‘didn’t + 원래 동사’를 씁니다.', [
        ['I didn’t eat.', '나 안 먹었어.'], ['I didn’t know.', '나 몰랐어.'], ['I didn’t see it.', '나 못 봤어.'], ['I didn’t go.', '나 안 갔어.'], ['I didn’t do it.', '나 그거 안 했어.'],
      ]],
      [74, 'Did you ~? (너 ~했어?)', '과거에 어떤 행동을 했는지 물어봅니다.', [
        ['Did you eat lunch?', '너 점심 먹었어?'], ['Did you sleep well?', '너 잘 잤어?'], ['Did you finish it?', '너 그거 다 끝냈어?'], ['Did you hear that?', '너 그거 들었어?'], ['Did you study?', '너 공부했어?'],
      ]],
      [75, 'What did you ~? (너 뭐 ~했어?)', '과거에 무엇을 했는지, 먹었는지 물어봅니다.', [
        ['What did you do?', '너 뭐 했어?'], ['What did you eat?', '너 뭐 먹었어?'], ['What did you buy?', '너 뭐 샀어?'], ['What did you say?', '너 뭐라고 말했어?'], ['What did you watch?', '너 뭐 봤어?'],
      ]],
      [76, 'Where did you ~? (너 어디서 ~했어?)', '과거 행동의 장소를 물어볼 때 씁니다.', [
        ['Where did you go?', '너 어디 갔었어?'], ['Where did you buy it?', '너 그거 어디서 샀어?'], ['Where did you find it?', '너 그거 어디서 찾았어?'], ['Where did you eat?', '너 어디서 먹었어?'], ['Where did you put it?', '너 그거 어디 뒀어?'],
      ]],
      [77, 'When did you ~? (너 언제 ~했어?)', '과거 행동의 시간을 물어볼 때 씁니다.', [
        ['When did you arrive?', '너 언제 도착했어?'], ['When did you wake up?', '너 언제 일어났어?'], ['When did you start?', '너 언제 시작했어?'], ['When did you come back?', '너 언제 돌아왔어?'], ['When did you meet him?', '너 언제 그 사람 만났어?'],
      ]],
      [78, 'Why did you ~? (너 왜 ~했어?)', '과거 행동의 이유를 물어볼 때 씁니다.', [
        ['Why did you laugh?', '너 왜 웃었어?'], ['Why did you cry?', '너 왜 울었어?'], ['Why did you leave?', '너 왜 떠났어?'], ['Why did you do that?', '너 왜 그랬어?'], ['Why did you say that?', '너 왜 그렇게 말했어?'],
      ]],
      [79, 'I tried to ~ (나는 ~하려고 했어)', '해 보려고 노력했던 과거 행동을 말합니다.', [
        ['I tried to call you.', '나 너한테 전화하려고 했어.'], ['I tried to help.', '나 도우려고 했어.'], ['I tried to open it.', '나 그거 열어보려고 했어.'], ['I tried to study.', '나 공부하려고 했어.'], ['I tried to wake up.', '나 일어나려고 했어.'],
      ]],
      [80, 'I forgot to ~ (나는 ~하는 걸 깜빡했어)', '해야 할 일을 잊어버렸을 때 바로 쓰는 표현입니다.', [
        ['I forgot to bring it.', '나 그거 가져오는 걸 깜빡했어.'], ['I forgot to call.', '나 전화하는 걸 깜빡했어.'], ['I forgot to lock the door.', '나 문 잠그는 걸 깜빡했어.'], ['I forgot to study.', '나 공부하는 걸 깜빡했어.'], ['I forgot to turn it off.', '나 끄는 걸 깜빡했어.'],
      ]],
    ],
  },
  {
    week: 6, day: 11, topic: '미래·추측·질문 확장', subtitle: '미래의 일과 제안하기',
    patterns: [
      [81, 'I will ~ (나는 ~할게 / ~할 거야)', '지금 바로 결심한 미래의 행동을 말합니다.', [
        ['I will do it.', '내가 할게.'], ['I will help you.', '내가 도와줄게.'], ['I will be back.', '금방 돌아올게.'], ['I will call you.', '전화할게.'], ['I will try.', '한번 해볼게.'],
      ]],
      [82, 'I won’t ~ (나는 ~ 안 할 거야)', '‘will not’을 줄여 ‘won’t’로 강하게 다짐합니다.', [
        ['I won’t forget.', '나 잊지 않을게.'], ['I won’t be late.', '나 안 늦을게.'], ['I won’t do it again.', '다시는 안 그럴게.'], ['I won’t tell anyone.', '아무한테도 말 안 할게.'], ['I won’t give up.', '포기 안 할 거야.'],
      ]],
      [83, 'Will you ~? (너 ~해 줄래? / ~할 거야?)', '상대방의 의지나 부탁을 가볍게 묻습니다.', [
        ['Will you come?', '너 올 거야?'], ['Will you help me?', '나 좀 도와줄래?'], ['Will you wait for me?', '나 기다려줄래?'], ['Will you be okay?', '너 괜찮을 거야?'], ['Will you join us?', '같이 할래?'],
      ]],
      [84, 'It will be ~ (그것은 ~할 거야)', '앞으로의 날씨나 상황을 추측해서 말합니다.', [
        ['It will be fun.', '재밌을 거야.'], ['It will be sunny.', '날씨가 맑을 거야.'], ['It will be okay.', '괜찮을 거야.'], ['It will be cold tonight.', '오늘 밤 추울 거야.'], ['It will be easy.', '쉬울 거야.'],
      ]],
      [85, 'What time ~? (몇 시에 ~해?)', '정확한 시간을 물어볼 때 씁니다.', [
        ['What time is it?', '지금 몇 시야?'], ['What time do you wake up?', '몇 시에 일어나?'], ['What time does it start?', '몇 시에 시작해?'], ['What time are we leaving?', '우리 몇 시에 출발해?'], ['What time is dinner?', '저녁 몇 시야?'],
      ]],
      [86, 'What kind of ~? (어떤 종류의 ~?)', '취향이나 종류를 자세히 물어볼 때 씁니다.', [
        ['What kind of food?', '어떤 음식?'], ['What kind of music do you like?', '어떤 음악 좋아해?'], ['What kind of movie is it?', '어떤 영화야?'], ['What kind of dog is that?', '저거 무슨 종 강아지야?'], ['What kind of game?', '무슨 게임이야?'],
      ]],
      [87, 'How about ~? (~는 어때?)', '제안을 하거나 의견을 물어볼 때 아주 편하게 씁니다.', [
        ['How about pizza?', '피자는 어때?'], ['How about tomorrow?', '내일은 어때?'], ['How about this one?', '이건 어때?'], ['How about you?', '너는 어때?'], ['How about going out?', '나가는 건 어때?'],
      ]],
      [88, 'Why don’t we ~? (우리 ~하는 게 어때?)', '함께 하자고 부드럽게 권유할 때 씁니다.', [
        ['Why don’t we go?', '우리 가는 게 어때?'], ['Why don’t we eat?', '우리 밥 먹을까?'], ['Why don’t we rest?', '우리 좀 쉴까?'], ['Why don’t we try again?', '다시 해볼까?'], ['Why don’t we play soccer?', '우리 축구할까?'],
      ]],
    ],
  },
  {
    week: 6, day: 12, topic: '미래·추측·질문 확장', subtitle: '다양한 의문사로 질문 확장하기',
    patterns: [
      [89, 'What’s your favorite ~? (네가 제일 좋아하는 ~가 뭐야?)', '상대방의 최애를 묻는 최고의 친화력 패턴입니다.', [
        ['What’s your favorite color?', '제일 좋아하는 색이 뭐야?'], ['What’s your favorite food?', '제일 좋아하는 음식이 뭐야?'], ['What’s your favorite animal?', '제일 좋아하는 동물이 뭐야?'], ['What’s your favorite song?', '제일 좋아하는 노래가 뭐야?'], ['What’s your favorite subject?', '제일 좋아하는 과목이 뭐야?'],
      ]],
      [90, 'How do you ~? (어떻게 ~해?)', '방법이나 철자를 물어볼 때 씁니다.', [
        ['How do you spell it?', '철자가 어떻게 돼?'], ['How do you get to school?', '학교에 어떻게 가?'], ['How do you make this?', '이거 어떻게 만들어?'], ['How do you say this in English?', '이거 영어로 뭐라고 해?'], ['How do you know?', '어떻게 알아?'],
      ]],
      [91, 'How long ~? (얼마나 오래 ~해?)', '걸리는 시간이나 기간을 물어봅니다.', [
        ['How long does it take?', '얼마나 걸려?'], ['How long will you stay?', '얼마나 머무를 거야?'], ['How long is the movie?', '영화가 몇 분(시간)이야?'], ['How long is the break?', '쉬는 시간 얼마나 돼?'], ['How long did you wait?', '얼마나 기다렸어?'],
      ]],
      [92, 'How often ~? (얼마나 자주 ~해?)', '반복하는 횟수(빈도)를 물어볼 때 씁니다.', [
        ['How often do you exercise?', '얼마나 자주 운동해?'], ['How often do you go there?', '거기 얼마나 자주 가?'], ['How often do you read?', '얼마나 자주 책 읽어?'], ['How often does the bus come?', '버스 얼마나 자주 와?'], ['How often do you play games?', '게임 얼마나 자주 해?'],
      ]],
      [93, 'Who is ~? (~가 누구야?)', '사람의 정체를 물어볼 때 씁니다.', [
        ['Who is that?', '저 사람 누구야?'], ['Who is your teacher?', '네 선생님 누구셔?'], ['Who is calling?', '누구 전화야?'], ['Who is next?', '다음 사람 누구야?'], ['Who is your best friend?', '네 제일 친한 친구 누구야?'],
      ]],
      [94, 'Whose ~ is this? (이거 누구 ~야?)', '물건의 주인을 찾을 때 쓰는 패턴입니다.', [
        ['Whose bag is this?', '이거 누구 가방이야?'], ['Whose phone is this?', '이거 누구 휴대폰이야?'], ['Whose pen is this?', '이거 누구 펜이야?'], ['Whose turn is it?', '누구 차례야?'], ['Whose shoes are these?', '이거 누구 신발이야?'],
      ]],
      [95, 'Which one ~? (어느 것 ~해?)', '두 개 이상 중에서 하나를 고르게 할 때 씁니다.', [
        ['Which one is better?', '어느 게 더 좋아?'], ['Which one do you like?', '어느 게 좋아?'], ['Which one is yours?', '어느 게 네 거야?'], ['Which one is bigger?', '어느 게 더 커?'], ['Which one do you want?', '어느 거 원해?'],
      ]],
      [96, 'Where is ~? (~가 어디 있어?)', '장소나 물건의 위치를 물어봅니다.', [
        ['Where is my bag?', '내 가방 어디 있어?'], ['Where is the restroom?', '화장실 어디예요?'], ['Where is your mom?', '엄마 어디 계셔?'], ['Where is the bus stop?', '버스 정류장 어디예요?'], ['Where is my phone?', '내 휴대폰 어디 있지?'],
      ]],
    ],
  },
  {
    week: 7, day: 13, topic: '일상 구어체 핵심 덩어리', subtitle: '시간, 난이도, 오감 표현하기',
    patterns: [
      [97, 'It’s time to ~ (~할 시간이야)', '무언가를 시작해야 할 때가 됐음을 알립니다.', [
        ['It’s time to go.', '갈 시간이야.'], ['It’s time to sleep.', '잘 시간이야.'], ['It’s time to eat.', '밥 먹을 시간이야.'], ['It’s time to wake up.', '일어날 시간이야.'], ['It’s time to study.', '공부할 시간이야.'],
      ]],
      [98, 'It’s hard to ~ (~하는 건 어려워)', '어떤 행동이 어렵다고 느낄 때 씁니다.', [
        ['It’s hard to say.', '말하기 어려워.'], ['It’s hard to believe.', '믿기 어렵다.'], ['It’s hard to understand.', '이해하기 어려워.'], ['It’s hard to wake up early.', '일찍 일어나기 힘들어.'], ['It’s hard to wait.', '기다리기 힘들어.'],
      ]],
      [99, 'It’s easy to ~ (~하는 건 쉬워)', '어떤 행동이 쉽다고 느낄 때 씁니다.', [
        ['It’s easy to use.', '사용하기 쉬워.'], ['It’s easy to learn.', '배우기 쉬워.'], ['It’s easy to make.', '만들기 쉬워.'], ['It’s easy to find.', '찾기 쉬워.'], ['It’s easy to remember.', '기억하기 쉬워.'],
      ]],
      [100, 'It’s fun to ~ (~하는 건 재밌어)', '즐거운 활동을 설명할 때 씁니다.', [
        ['It’s fun to play.', '노는 건 재밌어.'], ['It’s fun to watch.', '보는 건 재밌어.'], ['It’s fun to learn English.', '영어 배우는 건 재밌어.'], ['It’s fun to travel.', '여행하는 건 재밌어.'], ['It’s fun to swim.', '수영하는 건 재밌어.'],
      ]],
      [101, 'It looks ~ (~해 보여)', '눈으로 보았을 때의 느낌을 말합니다.', [
        ['It looks good.', '좋아 보여.'], ['It looks delicious.', '맛있어 보인다.'], ['It looks heavy.', '무거워 보여.'], ['It looks easy.', '쉬워 보여.'], ['It looks fun.', '재밌어 보여.'],
      ]],
      [102, 'It sounds ~ (~하게 들려)', '귀로 들었을 때의 느낌이나 반응을 말합니다.', [
        ['It sounds good.', '좋은 생각 같아.'], ['It sounds fun.', '재밌겠다.'], ['It sounds great!', '정말 멋지게 들린다!'], ['It sounds hard.', '어렵게 들리네.'], ['It sounds nice.', '좋아 보인다(들린다).'],
      ]],
      [103, 'It tastes ~ (~한 맛이 나)', '음식을 먹어본 느낌을 말합니다.', [
        ['It tastes good.', '맛있어.'], ['It tastes sweet.', '달콤해.'], ['It tastes salty.', '짜다.'], ['It tastes sour.', '시다.'], ['It tastes spicy.', '맵다.'],
      ]],
      [104, 'It smells ~ (~한 냄새가 나)', '코로 맡은 냄새의 느낌을 말합니다.', [
        ['It smells good.', '냄새 좋다.'], ['It smells delicious.', '맛있는 냄새가 나.'], ['It smells sweet.', '달콤한 냄새가 나.'], ['It smells bad.', '냄새 안 좋아.'], ['It smells like pizza.', '피자 냄새가 나.'],
      ]],
    ],
  },
  {
    week: 7, day: 14, topic: '일상 구어체 핵심 덩어리', subtitle: '생각, 희망, 감사, 주의 표현하기',
    patterns: [
      [105, 'I think ~ (내 생각엔 ~인 것 같아)', '자신의 생각이나 의견을 부드럽게 말합니다.', [
        ['I think so.', '나도 그렇게 생각해.'], ['I think it’s good.', '내 생각엔 좋은 것 같아.'], ['I think you’re right.', '네 말이 맞는 것 같아.'], ['I think it’s raining.', '비 오는 것 같아.'], ['I think we’re late.', '우리 늦은 것 같아.'],
      ]],
      [106, 'I don’t think ~ (내 생각엔 ~ 아닌 것 같아)', '부정적인 생각일 때는 앞쪽에 ‘don’t’를 붙입니다.', [
        ['I don’t think so.', '난 그렇게 생각 안 해.'], ['I don’t think it’s true.', '사실이 아닌 것 같아.'], ['I don’t think I can go.', '나 못 갈 것 같아.'], ['I don’t think it’s cold.', '안 추운 것 같아.'], ['I don’t think he’s here.', '그 사람 여기 없는 것 같아.'],
      ]],
      [107, 'I hope ~ (~하길 바라 / ~였으면 좋겠어)', '좋은 일이 일어나길 바랄 때 씁니다.', [
        ['I hope so.', '그랬으면 좋겠어.'], ['I hope you feel better.', '얼른 나았으면 좋겠어.'], ['I hope you like it.', '마음에 들었으면 좋겠어.'], ['I hope it doesn’t rain.', '비가 안 왔으면 좋겠어.'], ['I hope we win.', '우리가 이겼으면 좋겠어.'],
      ]],
      [108, 'I feel like ~ (나 ~하고 싶은 기분이야)', '그날의 기분에 따라 땡기는 것을 말합니다.', [
        ['I feel like pizza.', '오늘 피자가 땡겨.'], ['I feel like sleeping.', '자고 싶은 기분이야.'], ['I feel like going home.', '집에 가고 싶어.'], ['I feel like eating ice cream.', '아이스크림 먹고 싶어.'], ['I feel like crying.', '울고 싶은 기분이야.'],
      ]],
      [109, 'Thank you for ~ (~해 줘서 고마워)', '고마운 이유를 뒤에 딱 붙여 말합니다.', [
        ['Thank you for the gift.', '선물 고마워.'], ['Thank you for your help.', '도와줘서 고마워.'], ['Thank you for waiting.', '기다려줘서 고마워.'], ['Thank you for coming.', '와줘서 고마워.'], ['Thank you for dinner.', '저녁 고마워.'],
      ]],
      [110, 'Excuse me, ~ (실례지만, ~ / 저기요, ~)', '모르는 사람에게 말을 걸거나 양해를 구할 때 씁니다.', [
        ['Excuse me, where is the bank?', '실례지만 은행이 어디 있나요?'], ['Excuse me, what time is it?', '실례지만 몇 시인가요?'], ['Excuse me, can I pass?', '실례지만 좀 지나갈게요.'], ['Excuse me, is this seat taken?', '실례지만 이 자리 주인 있나요?'], ['Excuse me, can you help me?', '저기요, 좀 도와주실 수 있나요?'],
      ]],
      [111, 'Don’t forget to ~ (~하는 거 잊지 마)', '상대방에게 꼭 챙겨야 할 일을 알려줍니다.', [
        ['Don’t forget to study.', '공부하는 거 잊지 마.'], ['Don’t forget to call me.', '전화하는 거 잊지 마.'], ['Don’t forget to brush your teeth.', '양치하는 거 잊지 마.'], ['Don’t forget to bring your bag.', '가방 챙기는 거 잊지 마.'], ['Don’t forget to smile.', '웃는 거 잊지 마.'],
      ]],
      [112, 'Be careful ~ (조심해!)', '위험하거나 실수하지 않도록 주의를 줍니다.', [
        ['Be careful!', '조심해!'], ['Be careful with that.', '그거 조심히 다뤄.'], ['Be careful on the stairs.', '계단 조심해.'], ['Be careful not to fall.', '넘어지지 않게 조심해.'], ['Be careful when you cross.', '건널 때 조심해.'],
      ]],
    ],
  },
  {
    week: 8, day: 15, topic: '실전 대화 완성·고급 기초', subtitle: '자연스러운 원어민 기초 패턴 익히기',
    patterns: [
      [113, 'I’m gonna ~ (나 ~할 거야 (구어체))', '‘I’m going to’를 원어민이 빠르게 줄여 말하는 소리입니다.', [
        ['I’m gonna go.', '나 갈 거야.'], ['I’m gonna eat.', '나 먹을 거야.'], ['I’m gonna sleep.', '나 잘 거야.'], ['I’m gonna try.', '나 해볼 거야.'], ['I’m gonna call you.', '전화할게.'],
      ]],
      [114, 'I’m supposed to ~ (나 ~하기로 되어 있어)', '약속이나 규칙 때문에 원래 해야 하는 일을 말합니다.', [
        ['I’m supposed to go home.', '나 집에 가기로 되어 있어.'], ['I’m supposed to meet him.', '나 그 사람 만나기로 했어.'], ['I’m supposed to clean my room.', '나 방 청소해야 해.'], ['I’m supposed to study now.', '나 지금 공부하기로 되어 있어.'], ['I’m supposed to be there.', '나 거기 가 있어야 해.'],
      ]],
      [115, 'I’d like ~ (저는 ~을 원해요 (공손))', '식당이나 가게에서 물건을 주문할 때 씁니다.', [
        ['I’d like some water.', '물 좀 주세요.'], ['I’d like a cheeseburger.', '치즈버거 하나 주세요.'], ['I’d like an orange juice.', '오렌지 주스 주세요.'], ['I’d like the menu, please.', '메뉴판 좀 주세요.'], ['I’d like a small one.', '작은 걸로 주세요.'],
      ]],
      [116, 'I’d like to ~ (저는 ~하고 싶어요 (공손))', '‘I want to’보다 부드럽고 공손한 표현입니다.', [
        ['I’d like to order.', '주문하고 싶어요.'], ['I’d like to go.', '가고 싶어요.'], ['I’d like to try that.', '그거 한번 해보고 싶어요.'], ['I’d like to ask a question.', '질문 하나 하고 싶어요.'], ['I’d like to sit here.', '여기 앉고 싶어요.'],
      ]],
      [117, 'Would you like ~? (~ 드시겠어요? / ~ 하실래요?)', '상대방에게 정중하게 권할 때 씁니다.', [
        ['Would you like some water?', '물 좀 드릴까요?'], ['Would you like some more?', '더 드실래요?'], ['Would you like a bag?', '봉투 필요하세요?'], ['Would you like to join us?', '함께 하시겠어요?'], ['Would you like to sit down?', '앉으시겠어요?'],
      ]],
      [118, 'I used to ~ (예전에 ~하곤 했어)', '지금은 아니지만 예전에 자주 했던 일을 말합니다.', [
        ['I used to live here.', '나 예전에 여기 살았었어.'], ['I used to like carrots.', '나 예전에 당근 좋아했었어.'], ['I used to play soccer.', '나 예전에 축구하곤 했어.'], ['I used to have a dog.', '나 예전에 강아지 키웠었어.'], ['I used to be shy.', '나 예전에 부끄럼 많이 탔어.'],
      ]],
      [119, 'I’m sure ~ (나는 ~라고 확신해)', '자신 있게 맞다고 말할 때 씁니다.', [
        ['I’m sure about that.', '그건 확실해.'], ['I’m sure you can do it.', '넌 할 수 있을 거야.'], ['I’m sure it’s okay.', '괜찮을 거라고 확신해.'], ['I’m sure he’ll come.', '그 사람 꼭 올 거야.'], ['I’m sure it’s fun.', '분명 재밌을 거야.'],
      ]],
      [120, 'I’m not sure ~ (나는 ~인지 잘 모르겠어)', '확실하지 않을 때 부드럽게 말합니다.', [
        ['I’m not sure.', '잘 모르겠어.'], ['I’m not sure about that.', '그건 잘 모르겠어.'], ['I’m not sure where it is.', '어디 있는지 잘 모르겠어.'], ['I’m not sure if I can go.', '갈 수 있을지 모르겠어.'], ['I’m not sure what time.', '몇 시인지 잘 모르겠어.'],
      ]],
    ],
  },
  {
    week: 8, day: 16, topic: '실전 대화 완성·고급 기초', subtitle: '대화 마무리와 생활 밀착 동사 패턴',
    patterns: [
      [121, 'What makes you ~? (뭐가 너를 ~하게 해?)', '상대방의 기분이나 생각의 이유를 묻습니다.', [
        ['What makes you happy?', '뭐가 널 행복하게 해?'], ['What makes you sad?', '뭐가 널 슬프게 해?'], ['What makes you angry?', '뭐가 널 화나게 해?'], ['What makes you say that?', '왜 그렇게 말해?'], ['What makes you think so?', '왜 그렇게 생각해?'],
      ]],
      [122, 'Let me ~ (내가 ~할게 / ~하게 해 줘)', '내가 먼저 나서서 해보겠다고 말합니다.', [
        ['Let me see.', '어디 보자.'], ['Let me help you.', '내가 도와줄게.'], ['Let me try.', '내가 해볼게.'], ['Let me know.', '나한테 알려줘.'], ['Let me check.', '내가 확인해 볼게.'],
      ]],
      [123, 'Tell me ~ (나한테 ~ 말해 줘)', '이야기나 정보를 알려달라고 요청합니다.', [
        ['Tell me more.', '더 말해 줘.'], ['Tell me the truth.', '사실대로 말해 줘.'], ['Tell me a story.', '이야기 하나 해 줘.'], ['Tell me your name.', '이름 알려줘.'], ['Tell me about your day.', '오늘 하루 어땠는지 말해 줘.'],
      ]],
      [124, 'Show me ~ (나한테 ~ 보여 줘)', '직접 눈으로 보고 싶을 때 말합니다.', [
        ['Show me!', '보여 줘!'], ['Show me your bag.', '가방 보여 줘.'], ['Show me the picture.', '사진 보여 줘.'], ['Show me how to do it.', '어떻게 하는지 보여 줘.'], ['Show me your drawing.', '그림 보여 줘.'],
      ]],
      [125, 'Give me ~ (나한테 ~ 줘)', '물건이나 기회를 달라고 짧게 말합니다.', [
        ['Give me a break.', '좀 쉬게 해 줘.'], ['Give me a second.', '잠깐만 줘.'], ['Give me five!', '하이파이브!'], ['Give me a hint.', '힌트 하나 줘.'], ['Give me that pen.', '저 펜 좀 줘.'],
      ]],
      [126, 'Help me ~ (내가 ~하는 것 좀 도와줘)', '도움이 필요할 때 바로 쓰는 표현입니다.', [
        ['Help me please.', '제발 도와줘.'], ['Help me find it.', '찾는 것 좀 도와줘.'], ['Help me carry this.', '이거 드는 것 좀 도와줘.'], ['Help me open it.', '여는 것 좀 도와줘.'], ['Help me clean up.', '치우는 것 좀 도와줘.'],
      ]],
      [127, 'Take a ~ (~ 좀 해 (동작 덩어리))', '원어민이 습관처럼 붙이는 가벼운 동작 표현입니다.', [
        ['Take a look.', '한번 봐.'], ['Take a break.', '좀 쉬어.'], ['Take a seat.', '앉아.'], ['Take a picture.', '사진 찍어.'], ['Take a shower.', '샤워해.'],
      ]],
      [128, 'Have a ~ (좋은 ~ 보내!)', '헤어질 때나 인사할 때 가장 따뜻하게 쓰는 표현입니다.', [
        ['Have a good day!', '좋은 하루 보내!'], ['Have a great time!', '즐거운 시간 보내!'], ['Have a nice weekend!', '즐거운 주말 보내!'], ['Have a safe trip!', '조심히 다녀와!'], ['Have a snack.', '간식 좀 먹어.'],
      ]],
    ],
  },
];
