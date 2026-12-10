const $ = s => document.querySelector(s),
    $$ = s => document.querySelectorAll(s),
    shuffle = a => [...a].sort(() => Math.random() - .5),
    pick = a => a[Math.floor(Math.random() * a.length)],
    esc = v => String(v).replace(/[&<>'"]/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
    } [c]));
const s = {
    card: null,
    flip: false,
    cardHistory: [],
    cardIndex: -1,
    difficulty: '初級',
    count: 10,
    questions: [],
    index: 0,
    correct: 0,
    wrong: [],
    started: 0,
    answer: null,
    locked: false
};

function renderCard() {
    let x = s.card;
    $('.card-stage').classList.toggle('is-flipped', s.flip);
    $('#card-side').textContent = s.flip ? '中文釋義' : '單字正面';
    $('#card').innerHTML = s.flip ? `<div><small>${esc(x.partOfSpeech)} · 全民英檢 ${esc(x.level)}</small><div class="detail">${esc(x.chinese)}</div><div class="hint">點擊回到單字</div></div>` : `<div><small>英文單字</small><div class="term">${esc(x.term)}</div><div class="hint">點擊查看中文釋義與級數</div></div>`
}

function nextCard() {
    if (s.cardIndex < s.cardHistory.length - 1) {
        s.cardIndex++;
        s.card = s.cardHistory[s.cardIndex]
    } else {
        let next;
        do next = pick(VOCABULARY);
        while (VOCABULARY.length > 1 && next === s.card);
        s.cardHistory.push(next);
        s.cardIndex++;
        s.card = next
    }
    s.flip = false;
    renderCard();
    updateCardNavigation()
}

function previousCard() {
    if (s.cardIndex < 1) return;
    s.cardIndex--;
    s.card = s.cardHistory[s.cardIndex];
    s.flip = false;
    renderCard();
    updateCardNavigation()
}

function updateCardNavigation() {
    $('#previous-card').disabled = s.cardIndex < 1; $('#card-number').textContent = s.cardIndex + 1
}

function showMode(mode) {
    $$('.mode').forEach(x => (x.classList.toggle('active', x.dataset.mode === mode), x.setAttribute('aria-pressed', x.dataset.mode === mode)));
    $('#cards').hidden = mode !== 'cards';
    $('#quiz').hidden = mode !== 'quiz';
    $('#library').hidden = mode !== 'library';
    if (mode === 'library') { libraryLastStart = -1; renderLibrary() }
}

const libraryCollator = new Intl.Collator('en', {
        sensitivity: 'base'
    }),
    libraryWords = Object.fromEntries(['初級', '中級', '中高級'].map(level => [level, VOCABULARY.filter(x => x.level === level).sort((a, b) => libraryCollator.compare(a.term, b.term))]));
let libraryLevel = '初級',
    libraryLastStart = -1,
    libraryLastHeight = 0;

function libraryRowHeight() {
    return window.matchMedia('(max-width:520px)').matches ? 64 : 48
}

function renderLibrary(resetScroll = false) {
    let words = libraryWords[libraryLevel],
        list = $('#library-list'),
        rowHeight = libraryRowHeight();
    if (resetScroll) list.scrollTop = 0;
    let start = Math.max(0, Math.floor(list.scrollTop / rowHeight) - 6),
        visible = Math.ceil(list.clientHeight / rowHeight) + 12;
    $('#library-count').textContent = `共 ${words.length} 個單字`;
    $('#library-spacer').style.height = `${words.length * rowHeight}px`;
    if (start === libraryLastStart && rowHeight === libraryLastHeight) return;
    libraryLastStart = start;
    libraryLastHeight = rowHeight;
    $('#library-rows').style.transform = `translateY(${start * rowHeight}px)`;
    $('#library-rows').replaceChildren(...words.slice(start, start + visible).map(x => {
        let row = document.createElement('article');
        row.className = 'library-row';
        row.innerHTML = `<strong>${esc(x.term)}</strong><span>${esc(x.chinese)}</span><small>${esc(x.partOfSpeech)}</small>`;
        return row
    }))
}

function meanings(x) {
    return x.chinese.split('、').filter(Boolean)
}

function primaryPartOfSpeech(x) {
    let primary = x.partOfSpeech.toLowerCase().split('/')[0].replace('.', '').trim();
    return {
        n: 'noun',
        v: 'verb',
        adj: 'adjective',
        adv: 'adverb',
        prep: 'preposition',
        conj: 'conjunction',
        pron: 'pronoun',
        interj: 'interjection',
        art: 'article',
        aux: 'auxiliary'
    } [primary] || primary
}

const quizMeaningsByPartOfSpeech = VOCABULARY.reduce((groups, word) => {
    let group = primaryPartOfSpeech(word);
    (groups[group] ||= []).push(...meanings(word));
    return groups
}, {});

function setupQuestion() {
    let q = s.questions[s.index],
        correctAnswer = pick(meanings(q));
    s.answer = correctAnswer;
    s.locked = false;
    let opts = new Set([correctAnswer]),
        matchingMeanings = shuffle(quizMeaningsByPartOfSpeech[primaryPartOfSpeech(q)] || []);
    for (let meaning of matchingMeanings) {
        opts.add(meaning);
        if (opts.size === 4) break
    }
    $('#progress').textContent = `第 ${s.index+1} / ${s.count} 題`;
    $('#quiz-meter').max = s.count;
    $('#quiz-meter').value = s.index;
    $('#score').textContent = `答對 ${s.correct} 題`;
    $('#pos').textContent = `${q.partOfSpeech}｜選出一個正確中文意思`;
    $('#word').textContent = q.term;
    $('#feedback').textContent = '';
    $('#choices').replaceChildren(...shuffle([...opts]).map(x => {
        let b = document.createElement('button');
        b.type = 'button';
        b.className = 'choice';
        b.textContent = x;
        b.onclick = () => answer(x, b);
        return b
    }))
}

function answer(value, button) {
    if (s.locked) return;
    s.locked = true;
    let ok = value === s.answer;
    if (ok) s.correct++;
    else s.wrong.push({
        term: s.questions[s.index].term,
        your: value,
        answer: s.answer
    });
    for (let b of $('#choices').children) {
        b.disabled = true;
        if (b.textContent === s.answer) b.classList.add('correct')
    }
    if (!ok) button.classList.add('incorrect');
    $('#feedback').textContent = ok ? '答對了！' : '正確答案是「' + s.answer + '」';
    setTimeout(() => {
        s.index++;
        s.index < s.count ? setupQuestion() : finish()
    }, 1000)
}

function start() {
    let pool = VOCABULARY.filter(x => x.level === s.difficulty);
    s.count = Math.min(+$('#count').value, pool.length);
    s.questions = shuffle(pool).slice(0, s.count);
    s.index = 0;
    s.correct = 0;
    s.wrong = [];
    s.started = Date.now();
    $('#setup').hidden = true;
    $('#results').hidden = true;
    $('#playing').hidden = false;
    setupQuestion()
}

function finish() {
    let sec = Math.round((Date.now() - s.started) / 1000),
        m = Math.floor(sec / 60);
    $('#playing').hidden = true;
    $('#results').hidden = false;
    $('#result-time').textContent = `${m}:${String(sec%60).padStart(2,'0')}`;
    $('#result-rate').textContent = `${Math.round(s.correct/s.count*100)}%`;
    $('#result-score').textContent = `${s.correct}/${s.count}`;
    $('#review').innerHTML = s.wrong.length ? s.wrong.map(x => `<div class="review"><b>${esc(x.term)}</b><br>你的答案：${esc(x.your)}<br>正確答案：${esc(x.answer)}</div>`).join('') : '<p>全對！做得很好。</p>'
}
$$('.mode').forEach(b => b.onclick = () => showMode(b.dataset.mode));
$('#card').onclick = () => {
    s.flip = !s.flip;
    renderCard()
};
$('#previous-card').onclick = previousCard;
$('#next-card').onclick = nextCard;
$$('.level:not(.library-level)').forEach(b => b.onclick = () => {
    $$('.level:not(.library-level)').forEach(x => x.classList.toggle('selected', x === b));
    s.difficulty = b.dataset.level;
    $('#level-name').textContent = b.dataset.level
});
$$('.library-level').forEach(b => b.onclick = () => {
    $$('.library-level').forEach(x => x.classList.toggle('selected', x === b));
    libraryLevel = b.dataset.libraryLevel;
    libraryLastStart = -1;
    renderLibrary(true)
});
$('#library-list').addEventListener('scroll', () => renderLibrary(), {
    passive: true
});
window.addEventListener('resize', () => {
    libraryLastStart = -1;
    renderLibrary()
});
$('#count').oninput = e => $('#count-value').textContent = e.target.value + ' 題';
$('#start').onclick = start;
$('#again').onclick = () => {
    $('#results').hidden = true;
    $('#setup').hidden = false
};
$('#word-count').textContent = VOCABULARY.length;
nextCard();

document.querySelectorAll('[data-open]').forEach(button => button.onclick = () => {
    showMode(button.dataset.open);
    document.querySelector('#workspace').scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    document.querySelector('.mode.active').focus({preventScroll: true});
});
document.querySelectorAll('.level').forEach(button => {
    button.setAttribute('aria-pressed', button.classList.contains('selected'));
    button.addEventListener('click', () => document.querySelectorAll(button.classList.contains('library-level') ? '.library-level' : '.level:not(.library-level)').forEach(item => item.setAttribute('aria-pressed', item.classList.contains('selected'))));
});
