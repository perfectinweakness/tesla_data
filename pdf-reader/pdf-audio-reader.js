
(function(){
  "use strict";
  if (window.pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  }

  var BASE_WPM = 160; // words per minute at 1.0x — used for time + 15s skip estimates
  function wps(rate){ return (BASE_WPM/60) * rate; }
  function fmt(sec){
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec/60), s = sec%60;
    if (m>=60){ var h=Math.floor(m/60); return h+":"+String(m%60).padStart(2,"0")+":"+String(s).padStart(2,"0"); }
    return m+":"+String(s).padStart(2,"0");
  }

  // Elements
  var dropzone=document.getElementById('dropzone'), fileInput=document.getElementById('fileInput'),
      browseBtn=document.getElementById('browseBtn'), statusBar=document.getElementById('statusBar'),
      statusTitle=document.getElementById('statusTitle'), statusSub=document.getElementById('statusSub'),
      loadTrack=document.getElementById('loadTrack'), loadFill=document.getElementById('loadFill'),
      errorBox=document.getElementById('errorBox'), docHead=document.getElementById('docHead'),
      docTitle=document.getElementById('docTitle'), metaPages=document.getElementById('metaPages'),
      metaWords=document.getElementById('metaWords'), metaDuration=document.getElementById('metaDuration'),
      player=document.getElementById('player'), liveDot=document.getElementById('liveDot'),
      nowPlayingLabel=document.getElementById('nowPlayingLabel'), pageLabel=document.getElementById('pageLabel'),
      seekEl=document.getElementById('seek'), seekFill=document.getElementById('seekFill'), seekThumb=document.getElementById('seekThumb'),
      timeElapsed=document.getElementById('timeElapsed'), timeRemaining=document.getElementById('timeRemaining'), timeTotal=document.getElementById('timeTotal'),
      playBtn=document.getElementById('playBtn'), playIcon=document.getElementById('playIcon'), pauseIcon=document.getElementById('pauseIcon'),
      back15Btn=document.getElementById('back15Btn'), fwd15Btn=document.getElementById('fwd15Btn'), restartBtn=document.getElementById('restartBtn'),
      stopBtn=document.getElementById('stopBtn'), voiceSelect=document.getElementById('voiceSelect'),
      speedGroup=document.getElementById('speedGroup'), followBtn=document.getElementById('followBtn'),
      transcriptCard=document.getElementById('transcriptCard'), transcriptEl=document.getElementById('transcript'),
      transcriptSub=document.getElementById('transcriptSub'), newFileBtn=document.getElementById('newFileBtn'),
      copyTextBtn=document.getElementById('copyTextBtn');

  // State
  var doc = null; // {name, numPages, totalWords, chunks:[], pages:[] , fullText}
  var chunks = []; // {text, words:[], wordCount, startWord, page}
  var rate = 1.0;
  var currentWord = 0; // global word index (best estimate, updated on boundary + timer)
  var currentChunkIdx = 0;
  var isPlaying = false;
  var isPaused = false;
  var followText = true;
  var utteranceSeq = 0;
  var chunkStartedAt = 0;
  var chunkStartWord = 0;
  var activeUtteranceText = "";
  var tickTimer = null;
  var selectedVoice = null;
  var voices = [];

  // ---------- Voices ----------
  var voiceDetail = document.getElementById('voiceDetail');

  var REGION_BY_LANG = {
    'en-gb':'British','en-uk':'British','en-us':'American','en-au':'Australian','en-ca':'Canadian',
    'en-in':'Indian','en-ie':'Irish','en-nz':'New Zealand','en-za':'South African','en-sg':'Singaporean','en-ph':'Filipino',
    'de-de':'German','de-at':'Austrian German','de-ch':'Swiss German',
    'fr-fr':'French','fr-ca':'Canadian French','fr-be':'Belgian French','fr-ch':'Swiss French',
    'es-es':'Spanish','es-mx':'Mexican Spanish','es-us':'American Spanish','es-ar':'Argentinian Spanish','es-co':'Colombian Spanish','es-cl':'Chilean Spanish',
    'it-it':'Italian','pt-br':'Brazilian Portuguese','pt-pt':'Portuguese',
    'nl-nl':'Dutch','nl-be':'Belgian Dutch',
    'ja-jp':'Japanese','ko-kr':'Korean','zh-cn':'Chinese','zh-tw':'Taiwanese Chinese','zh-hk':'Hong Kong Chinese',
    'ru-ru':'Russian','pl-pl':'Polish','sv-se':'Swedish','da-dk':'Danish','nb-no':'Norwegian','no-no':'Norwegian','nn-no':'Norwegian','fi-fi':'Finnish',
    'tr-tr':'Turkish','hi-in':'Hindi','id-id':'Indonesian','th-th':'Thai','vi-vn':'Vietnamese','uk-ua':'Ukrainian',
    'cs-cz':'Czech','sk-sk':'Slovak','hu-hu':'Hungarian','ro-ro':'Romanian','el-gr':'Greek','he-il':'Hebrew','ar-eg':'Egyptian Arabic','ar-sa':'Arabic'
  };
  var LANG_BY_CODE = { en:'English', de:'German', fr:'French', es:'Spanish', it:'Italian', pt:'Portuguese', nl:'Dutch', ja:'Japanese', ko:'Korean', zh:'Chinese', ru:'Russian', pl:'Polish', sv:'Swedish', da:'Danish', nb:'Norwegian', no:'Norwegian', fi:'Finnish', tr:'Turkish', hi:'Hindi', id:'Indonesian', th:'Thai', vi:'Vietnamese', uk:'Ukrainian', cs:'Czech', sk:'Slovak', hu:'Hungarian', ro:'Romanian', el:'Greek', he:'Hebrew', ar:'Arabic' };

  var FEMALE_NAMES = ['samantha','zira','susan','hazel','catherine','karen','moira','fiona','tessa','veena','allison','ava','joanna','salli','kimberly','ivy','ruth','aria','jenny','emma','ana','michelle','ashley','libby','mia','sonia','natasha','leah','amy','olivia','sophia','isabella','charlotte','evelyn','harper','ella','grace','chloe','victoria','lily','violet','nora','hannah','serena','kate','alice','claire','lucy','anna','maria','elena','laura','sara','sarah','julia','katja','marlene','petra','angelica','paulina','lucia','carmen','conchita','monica','esperanza','marisol','aurelie','virginie','amelie','celine','lea','marie','audrey','denise','sylvie','nathalie','isabelle','caroline','federica','chiara','bianca','elsa','paola','silvia','giulia','renata','fernanda','camila','mariana','aline','vitoria','kyoko','nanami','haruka','ayumi','yuna','seoyeon','jiwoo','sunhi','heami','mei','ting','xiao','hui','yan','ling','lili','hanh','linh','priya','aditi','neha','kavya','ananya','lekha','kalpana','madhur','katarzyna','zofia','agnieszka','ewa','magdalena','natalia','olga','tatiana','irina','ekaterina','anastasia','yulia','svetlana','oksana','galina','larisa','nina','milena','lucie','tereza','katerina','eliska','zuzana','eva','jana','hanna','satu','heidi','aina','elin','astrid','ingrid','liv','solveig','sigrid','kari','marit','ida','thea','sofie','maja','wilma','alma','agnes','ebba','freja','clara','mathilde','alberte','sofia','julie','camille','zoe','manon','jade','louise','ambre','louna','yuki','aiko','hana','sakura','yui','rin','akari','himari'];
  var MALE_NAMES = ['alex','daniel','david','mark','george','james','fred','tom','thomas','arthur','brian','christopher','eric','guy','roger','ryan','aaron','albert','andrew','anthony','antonio','benjamin','brandon','carl','carlos','charles','christian','dan','diego','dominic','donald','douglas','dylan','edward','elliot','enrique','erik','ethan','evan','federico','felipe','felix','fernando','francesco','francisco','frank','gabriel','gareth','gary','gavin','geoffrey','gerald','giorgio','giovanni','giuseppe','gordon','graham','grant','gregory','guillermo','gustavo','hans','harald','harold','harry','hector','henry','herbert','hiroshi','howard','hugh','hugo','ian','igor','ivan','jacob','jacques','jaime','javier','jean','jens','jerome','jesse','jesus','jimmy','joachim','joaquin','joe','joel','johan','johann','johannes','john','jonathan','jorge','jose','josef','joseph','joshua','juan','julian','justin','karl','keith','kelvin','ken','kenneth','kevin','klaus','kurt','kyle','lambert','lamberto','lars','larry','laurent','laurence','laurie','lawrence','leandro','lee','leif','leigh','leighton','leighton','leon','leonard','leonardo','luca','matteo','alessandro','lorenzo','davide','simone','riccardo','daniele','stefano','alberto','emanuele','filippo','mattia','michele','marco','gabriele','stefan','lukas','paul','finn','luis','elias','noah','maximilian','alexander','moritz','tim','jan','niklas','simon','fabian','oliver','william','liam','owen','nathan','caleb','luke','adam','isaac','nolan','hunter','levi','lucas','aaron','connor','sebastian','logan','mason','elijah','reed','yannick','yann','stewart','stuart','stephen','steven','stewart'];
  // Younger-sounding modern / neural voices
  var YOUNGER_NAMES = ['aria','jenny','ana','emma','ava','allison','ivy','kimberly','salli','joanna','libby','mia','sonia','natasha','michelle','ashley','amber','lily','nora','olivia','sophia','ella','grace','chloe','isabella','charlotte','amelia','harper','evelyn','abigail','emily','camila','luna','avery','mila','scarlett','penelope','layla','lillian','addison','ellie','stella','natalie','leah','hazel','violet','aurora','savannah','audrey','brooklyn','bella','claire','skylar','anna','caroline','kennedy','samantha','maya','kinsley','naomi','aaliyah','elena','ariana','gabriella','alice','madelyn','ruby','eva','serenity','autumn','adalyn','hailey','gianna','valentina','isla','eliana','quinn','nevaeh','sadie','piper','lydia','alexa','josephine','emery','julia','delilah','arianna','vivian','kayla','lyla'];

  function extractPersona(name){
    if (!name) return "";
    var cleaned = name
      .replace(/\(.*?\)/g,' ')
      .replace(/\b(microsoft|google|apple|samsung|amazon|ibm|nuance|acapela|cereproc|ivona|polly)\b/gi,' ')
      .replace(/\b(desktop|online|natural|neural|enhanced|premium|compact|eloquence|vocalizer|voice|english|en-us|en-gb|us|uk|american|british|australian|canadian|indian|irish|scottish|welsh|male|female|man|woman|girl|boy|younger|older|adult|child|kid|teen|young|old)\b/gi,' ')
      .replace(/[-–—_,.]/g,' ')
      .replace(/\s+/g,' ').trim();
    if (!cleaned) return "";
    var parts = cleaned.split(' ').filter(Boolean);
    // Prefer a capitalised personal name token
    for (var i=0;i<parts.length;i++){
      var p = parts[i].replace(/[^A-Za-zÀ-ÿ'’-]/g,'');
      if (p && p.length>1) return p.charAt(0).toUpperCase()+p.slice(1);
    }
    return "";
  }

  function regionLabel(v){
    var lang = (v.lang||'').toLowerCase().replace('_','-');
    if (REGION_BY_LANG[lang]) return REGION_BY_LANG[lang];
    var nameL = (v.name||'').toLowerCase();
    if (/\buk\b|united kingdom|great britain|british/.test(nameL)) return 'British';
    if (/\bus\b|united states|american/.test(nameL)) return 'American';
    if (/australia/.test(nameL)) return 'Australian';
    if (/canada/.test(nameL)) return 'Canadian';
    if (/ireland|irish/.test(nameL)) return 'Irish';
    if (/india/.test(nameL)) return 'Indian';
    if (/scotland|scottish/.test(nameL)) return 'Scottish';
    if (/wales|welsh/.test(nameL)) return 'Welsh';
    if (/new zealand/.test(nameL)) return 'New Zealand';
    if (/south africa/.test(nameL)) return 'South African';
    var base = lang.split('-')[0];
    if (LANG_BY_CODE[base]) return LANG_BY_CODE[base];
    if (lang) return lang.toUpperCase();
    return 'International';
  }

  function friendlyVoiceLabel(v){
    var name = v.name||'';
    var nameL = name.toLowerCase();
    var persona = extractPersona(name);
    var personaL = persona.toLowerCase();
    var region = regionLabel(v);

    var gender = '';
    if (/\bfemale\b/.test(nameL)) gender = 'Woman';
    else if (/\bmale\b/.test(nameL)) gender = 'Man';
    else if (FEMALE_NAMES.indexOf(personaL)!==-1) gender = 'Woman';
    else if (MALE_NAMES.indexOf(personaL)!==-1) gender = 'Man';
    else {
      // scan full name for a known first name anywhere
      var tokens = nameL.replace(/[^a-zà-ÿ ]/g,' ').split(/\s+/);
      for (var i=0;i<tokens.length;i++){
        if (FEMALE_NAMES.indexOf(tokens[i])!==-1){ gender='Woman'; if(!persona) persona=tokens[i]; break; }
        if (MALE_NAMES.indexOf(tokens[i])!==-1){ gender='Man'; if(!persona) persona=tokens[i]; break; }
      }
    }

    var isYounger = YOUNGER_NAMES.indexOf(personaL)!==-1 || /\bana\b/.test(nameL);
    // Microsoft Ana is explicitly a younger girl voice; Aria/Jenny read younger adult
    var age = '';
    if (gender==='Woman' && isYounger) age = 'Younger ';
    if (gender==='Man' && (personaL==='ryan' || personaL==='liam' || personaL==='noah')) age = 'Younger ';

    var style = '';
    if (/natural/.test(nameL)) style = ' · Natural';
    // Build main label
    var main;
    if (region==='British' && gender==='Man') main = 'Great British Man';
    else if (region==='British' && gender==='Woman') main = 'Great British Woman';
    else if (gender) main = region + ' ' + age + gender;
    else main = region + ' Voice';

    if (persona && main.toLowerCase().indexOf(personaL)===-1){
      // Don't duplicate if persona is just a generic word
      main = main + ' — ' + persona.charAt(0).toUpperCase()+persona.slice(1);
    }
    return main + style;
  }

  function updateVoiceDetail(){
    if (!voiceDetail) return;
    if (!selectedVoice){
      voiceDetail.innerHTML = 'Using your browser&rsquo;s default voice. Pick a description above to change it — e.g. <strong>Great British Man</strong> or <strong>Younger Woman</strong>.';
      return;
    }
    var friendly = friendlyVoiceLabel(selectedVoice);
    voiceDetail.innerHTML = '<strong>'+friendly.replace(/</g,'&lt;')+'</strong> · System voice: '+ (selectedVoice.name||'').replace(/</g,'&lt;') + ' ('+(selectedVoice.lang||'')+')' + (selectedVoice.localService ? ' · On-device' : ' · Online');
  }

  function loadVoices(){
    if (!('speechSynthesis' in window)) return;
    voices = speechSynthesis.getVoices() || [];
    if (!voices.length) return;
    var prev = voiceSelect.value;
    voiceSelect.innerHTML = "";
    var def = document.createElement('option'); def.value=""; def.textContent="Default voice — your browser's pick"; voiceSelect.appendChild(def);
    // Prefer English voices first, keep all
    var sorted = voices.slice().sort(function(a,b){
      var ae = /^en/i.test(a.lang)?0:1, be = /^en/i.test(b.lang)?0:1;
      return ae-be || friendlyVoiceLabel(a).localeCompare(friendlyVoiceLabel(b)) || a.name.localeCompare(b.name);
    });
    var seen = {};
    sorted.forEach(function(v){
      var label = friendlyVoiceLabel(v);
      var base = label;
      var n = (seen[base]||0) + 1; seen[base]=n;
      if (n>1) label = base + ' ' + n;
      var o=document.createElement('option');
      o.value=v.name+"||"+v.lang; o.textContent=label;
      o.title = v.name + " ("+v.lang+")";
      voiceSelect.appendChild(o);
    });
    if (prev) voiceSelect.value = prev;
    applyVoiceSelection();
  }
  function applyVoiceSelection(){
    var val = voiceSelect.value;
    if (!val){ selectedVoice=null; updateVoiceDetail(); return; }
    var parts = val.split("||");
    selectedVoice = voices.find(function(v){ return v.name===parts[0] && v.lang===parts[1]; }) || null;
    updateVoiceDetail();
  }
  if ('speechSynthesis' in window){
    loadVoices();
    speechSynthesis.onvoiceschanged = loadVoices;
  }
  voiceSelect.addEventListener('change', function(){
    applyVoiceSelection();
    if (isPlaying && !isPaused){ restartFromWord(currentWord); }
  });

  // ---------- File handling ----------
  function showError(msg){ errorBox.textContent = msg; errorBox.classList.add('show'); }
  function clearError(){ errorBox.textContent=""; errorBox.classList.remove('show'); }
  function setLoading(on, title, sub, pct){
    statusBar.classList.toggle('show', !!on);
    loadTrack.classList.toggle('show', !!on);
    if (title) statusTitle.textContent = title;
    if (sub) statusSub.textContent = sub;
    if (typeof pct==='number') loadFill.style.width = Math.round(pct*100)+"%";
  }

  dropzone.addEventListener('click', function(e){ if(e.target!==browseBtn) fileInput.click(); });
  browseBtn.addEventListener('click', function(e){ e.stopPropagation(); fileInput.click(); });
  dropzone.addEventListener('keydown', function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); fileInput.click(); }});
  ['dragenter','dragover'].forEach(function(ev){ dropzone.addEventListener(ev, function(e){ e.preventDefault(); dropzone.classList.add('dragover'); }); });
  ['dragleave','drop'].forEach(function(ev){ dropzone.addEventListener(ev, function(e){ e.preventDefault(); dropzone.classList.remove('dragover'); }); });
  dropzone.addEventListener('drop', function(e){
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) handleFile(f);
  });
  fileInput.addEventListener('change', function(){ if(fileInput.files[0]) handleFile(fileInput.files[0]); fileInput.value=""; });
  newFileBtn.addEventListener('click', function(){ stopPlayback(true); fileInput.click(); });

  async function handleFile(file){
    clearError();
    if (!/\.pdf$/i.test(file.name) && file.type!=="application/pdf"){
      showError("That file doesn't look like a PDF. Please choose a .pdf file.");
      return;
    }
    if (!window.pdfjsLib){ showError("The PDF reader library couldn't load. Check your connection and try again."); return; }
    if (!('speechSynthesis' in window)){ showError("Your browser doesn't support text-to-speech, so this page can't read aloud. Try Chrome, Edge, or Safari."); return; }
    stopPlayback(true);
    setLoading(true, "Reading “"+file.name+"”…", "Opening document", 0.02);
    try{
      var buf = await file.arrayBuffer();
      var pdf = await pdfjsLib.getDocument({data: buf}).promise;
      var numPages = pdf.numPages;
      var pageTexts = [];
      var fullParts = [];
      for (var p=1; p<=numPages; p++){
        setLoading(true, "Reading “"+file.name+"”…", "Extracting page "+p+" of "+numPages, p/numPages);
        var page = await pdf.getPage(p);
        var tc = await page.getTextContent();
        // Reconstruct lines using transform Y changes
        var lines = [], curY = null, curLine = "";
        tc.items.forEach(function(it){
          var y = Math.round(it.transform[5]);
          if (curY===null){ curY=y; curLine=it.str; }
          else if (Math.abs(y-curY) > 2){ lines.push(curLine); curLine=it.str; curY=y; }
          else { curLine += (curLine && !curLine.endsWith(" ") && !it.str.startsWith(" ") ? " " : "") + it.str; }
          if (it.hasEOL){ lines.push(curLine); curLine=""; curY=null; }
        });
        if (curLine) lines.push(curLine);
        var text = lines.join("\n").replace(/[ \t]+/g," ").replace(/\n{3,}/g,"\n\n").trim();
        pageTexts.push({page:p, text:text});
        if (text) fullParts.push(text);
      }
      var fullText = fullParts.join("\n\n");
      var totalWords = fullText ? fullText.split(/\s+/).filter(Boolean).length : 0;
      if (!totalWords){
        setLoading(false);
        showError("No readable text was found in this PDF. This usually means it's a scanned image PDF. Try a PDF with selectable text, or run this one through OCR first.");
        return;
      }
      buildChunks(pageTexts);
      doc = { name: file.name, numPages: numPages, totalWords: totalWords, fullText: fullText };
      renderDoc();
      setLoading(false);
      // Scroll player into view on small screens
      setTimeout(function(){ player.scrollIntoView({behavior:'smooth', block:'start'}); }, 80);
    }catch(err){
      console.error(err);
      setLoading(false);
      showError("Couldn't open that PDF — it may be password-protected or damaged. Try another file. ("+(err && err.message ? err.message : "unknown error")+")");
    }
  }

  function splitSentences(text){
    // Split on sentence enders, keep chunks <= ~220 chars for reliable TTS
    var raw = text.replace(/\s+/g," ").match(/[^.!?…]+[.!?…]+["'”’)\]]*\s*|[^.!?…]+$/g) || [text];
    var out=[];
    raw.forEach(function(s){
      s=s.trim(); if(!s) return;
      if (s.length<=240){ out.push(s); return; }
      // Long sentence: split on commas/semicolons
      var parts = s.split(/(?<=[,;:])\s+/);
      var buf="";
      parts.forEach(function(pt){
        if ((buf+" "+pt).trim().length>220 && buf){ out.push(buf.trim()); buf=pt; }
        else buf = buf ? buf+" "+pt : pt;
      });
      if (buf.trim()) out.push(buf.trim());
    });
    return out.filter(Boolean);
  }

  function buildChunks(pageTexts){
    chunks = [];
    var gWord = 0;
    pageTexts.forEach(function(pt){
      if (!pt.text) return;
      // Split page into paragraphs first, then sentences
      var paras = pt.text.split(/\n\s*\n|\n/);
      paras.forEach(function(para){
        var sents = splitSentences(para);
        sents.forEach(function(s){
          var words = s.split(/\s+/).filter(Boolean);
          if (!words.length) return;
          chunks.push({ text:s, words:words, wordCount:words.length, startWord:gWord, page:pt.page, paraBreak:false });
          gWord += words.length;
        });
        if (chunks.length) chunks[chunks.length-1].paraBreak = true;
      });
    });
  }

  function renderDoc(){
    docTitle.textContent = doc.name;
    metaPages.textContent = doc.numPages + (doc.numPages===1 ? " page" : " pages");
    metaWords.textContent = doc.totalWords.toLocaleString() + " words";
    metaDuration.textContent = "≈ " + fmt(doc.totalWords / wps(rate)) + " at " + rate + "×";
    docHead.classList.add('show');
    player.classList.add('show');
    transcriptCard.classList.add('show');
    transcriptSub.textContent = chunks.length.toLocaleString() + " sentences · tap any sentence to jump there";
    // Render transcript
    transcriptEl.innerHTML = "";
    var lastPage = 0, currentPara = null;
    chunks.forEach(function(ch, idx){
      if (ch.page !== lastPage){
        lastPage = ch.page;
        var marker = document.createElement('div');
        marker.className = "page-marker"; marker.textContent = "Page " + ch.page;
        transcriptEl.appendChild(marker);
        currentPara = null;
      }
      if (!currentPara){
        currentPara = document.createElement('p'); currentPara.className="para";
        transcriptEl.appendChild(currentPara);
      }
      var span = document.createElement('span');
      span.className="chunk"; span.dataset.idx=idx; span.textContent = ch.text + " ";
      span.title = "Play from here — page " + ch.page;
      span.addEventListener('click', function(){ seekToWord(ch.startWord, true); });
      currentPara.appendChild(span);
      if (ch.paraBreak) currentPara = null;
    });
    currentWord = 0; currentChunkIdx = 0; isPlaying=false; isPaused=false;
    updatePlayUI(); updateProgressUI(); highlightChunk(0, false);
  }

  // ---------- Playback engine ----------
  function chunkIndexForWord(w){
    if (!chunks.length) return 0;
    if (w<=0) return 0;
    if (w>=doc.totalWords) return chunks.length-1;
    var lo=0, hi=chunks.length-1, ans=0;
    while(lo<=hi){ var mid=(lo+hi)>>1; if(chunks[mid].startWord<=w){ ans=mid; lo=mid+1; } else hi=mid-1; }
    return ans;
  }
  function totalSeconds(){ return doc ? doc.totalWords / wps(rate) : 0; }
  function elapsedSeconds(){ return doc ? currentWord / wps(rate) : 0; }

  function speakFromWord(wordIdx){
    if (!doc || !chunks.length) return;
    wordIdx = Math.max(0, Math.min(wordIdx, doc.totalWords-1));
    var idx = chunkIndexForWord(wordIdx);
    var ch = chunks[idx];
    var offsetInChunk = Math.max(0, wordIdx - ch.startWord);
    var textToSpeak = offsetInChunk>0 ? ch.words.slice(offsetInChunk).join(" ") : ch.text;
    currentChunkIdx = idx;
    currentWord = wordIdx;
    chunkStartWord = wordIdx;
    activeUtteranceText = textToSpeak;
    chunkStartedAt = Date.now();
    var seq = ++utteranceSeq;
    speechSynthesis.cancel();
    // Small delay after cancel — required in Chrome/Safari or the new utterance is swallowed
    setTimeout(function(){
      if (seq !== utteranceSeq) return;
      var u = new SpeechSynthesisUtterance(textToSpeak);
      u.rate = rate; u.pitch = 1;
      if (selectedVoice) u.voice = selectedVoice;
      u.onboundary = function(e){
        if (seq !== utteranceSeq) return;
        if (typeof e.charIndex === 'number'){
          var spoken = textToSpeak.slice(0, e.charIndex).split(/\s+/).filter(Boolean).length;
          currentWord = Math.min(chunkStartWord + spoken, doc.totalWords);
          updateProgressUI();
        }
      };
      u.onend = function(){
        if (seq !== utteranceSeq) return;
        // Advance to next chunk
        var next = idx + 1;
        if (next >= chunks.length){
          currentWord = doc.totalWords;
          isPlaying=false; isPaused=false;
          updatePlayUI(); updateProgressUI(); highlightChunk(-1,false);
          nowPlayingLabel.textContent = "FINISHED";
          liveDot.classList.remove('on');
          stopTick();
          return;
        }
        speakFromWord(chunks[next].startWord);
      };
      u.onerror = function(e){
        if (seq !== utteranceSeq) return;
        if (e.error === 'interrupted' || e.error === 'canceled') return;
        // 'synthesis-failed' etc: try to continue to next chunk once
        console.warn('TTS error', e.error);
      };
      isPlaying = true; isPaused = false;
      speechSynthesis.speak(u);
      updatePlayUI(); highlightChunk(idx, true);
      startTick();
      nowPlayingLabel.textContent = "NOW READING";
      liveDot.classList.add('on');
    }, 60);
  }

  function startTick(){
    stopTick();
    tickTimer = setInterval(function(){
      if (!isPlaying || isPaused || !doc) return;
      // Interpolate word position inside current chunk between boundary events
      var ch = chunks[currentChunkIdx];
      if (ch){
        var chunkDurMs = (ch.wordCount / wps(rate)) * 1000;
        var elapsedInChunk = Date.now() - chunkStartedAt;
        // Only nudge forward if boundary events are stale (some browsers fire few boundaries)
        var estWord = chunkStartWord + Math.floor((elapsedInChunk/1000) * wps(rate));
        var chunkEnd = ch.startWord + ch.wordCount;
        if (estWord > currentWord && estWord < chunkEnd) { currentWord = estWord; }
      }
      updateProgressUI();
    }, 250);
  }
  function stopTick(){ if (tickTimer){ clearInterval(tickTimer); tickTimer=null; } }

  function play(){
    if (!doc) return;
    if (!('speechSynthesis' in window)) return;
    if (isPaused && speechSynthesis.paused){
      speechSynthesis.resume();
      isPaused = false; isPlaying = true;
      chunkStartedAt = Date.now() - ((currentWord - chunkStartWord)/wps(rate))*1000;
      updatePlayUI(); startTick();
      nowPlayingLabel.textContent = "NOW READING"; liveDot.classList.add('on');
      return;
    }
    if (currentWord >= doc.totalWords) currentWord = 0;
    speakFromWord(currentWord);
  }
  function pause(){
    if (!('speechSynthesis' in window)) return;
    if (speechSynthesis.speaking && !speechSynthesis.paused){
      try{ speechSynthesis.pause(); }catch(e){}
      isPaused = true; isPlaying = true;
      updatePlayUI(); stopTick();
      nowPlayingLabel.textContent = "PAUSED"; liveDot.classList.remove('on');
      // Fallback check: if pause didn't take (some Android browsers), cancel & remember position
      setTimeout(function(){
        if (isPaused && !speechSynthesis.paused && speechSynthesis.speaking){
          utteranceSeq++; speechSynthesis.cancel();
          // isPlaying stays true but engine stopped; play() will restart from currentWord
          speechSynthesis._musePauseFallback = true;
        }
      }, 120);
    }
  }
  function stopPlayback(resetPosition){
    utteranceSeq++;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    isPlaying=false; isPaused=false; stopTick();
    if (resetPosition){ currentWord=0; currentChunkIdx=0; }
    updatePlayUI(); updateProgressUI();
    nowPlayingLabel.textContent = doc ? "READY" : "READY";
    liveDot.classList.remove('on');
    if (resetPosition) highlightChunk(doc?0:-1,false);
  }
  function restartFromWord(w){
    var wasPlaying = isPlaying;
    utteranceSeq++;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    isPlaying=false; isPaused=false; stopTick();
    currentWord = w;
    if (wasPlaying) speakFromWord(w); else { updatePlayUI(); updateProgressUI(); highlightChunk(chunkIndexForWord(w), false); }
  }
  function seekToWord(w, autoplay){
    w = Math.max(0, Math.min(w, doc ? doc.totalWords : 0));
    if (autoplay || isPlaying){
      speakFromWord(w);
    } else {
      utteranceSeq++;
      if ('speechSynthesis' in window) speechSynthesis.cancel();
      isPlaying=false; isPaused=false;
      currentWord=w; currentChunkIdx=chunkIndexForWord(w);
      updatePlayUI(); updateProgressUI(); highlightChunk(currentChunkIdx,false);
      nowPlayingLabel.textContent="READY"; liveDot.classList.remove('on');
    }
  }

  function skipSeconds(deltaSec){
    if (!doc) return;
    var deltaWords = Math.round(deltaSec * wps(rate));
    var target = Math.max(0, Math.min(currentWord + deltaWords, doc.totalWords-1));
    if (isPlaying && !isPaused){
      speakFromWord(target);
    } else if (isPaused){
      // Cancel paused utterance and cue at target, staying paused-state ready
      utteranceSeq++; speechSynthesis.cancel(); isPaused=false; isPlaying=false;
      currentWord=target; currentChunkIdx=chunkIndexForWord(target);
      updatePlayUI(); updateProgressUI(); highlightChunk(currentChunkIdx,false);
      nowPlayingLabel.textContent="READY — "+(deltaSec>0?"+":"")+deltaSec+"s"; liveDot.classList.remove('on');
    } else {
      seekToWord(target, false);
    }
  }

  // ---------- UI updates ----------
  function updatePlayUI(){
    var showPause = isPlaying && !isPaused;
    playIcon.style.display = showPause ? "none" : "";
    pauseIcon.style.display = showPause ? "" : "none";
    playBtn.setAttribute('aria-label', showPause ? "Pause" : "Play");
  }
  function highlightChunk(idx, scroll){
    var prev = transcriptEl.querySelector('.chunk.active');
    if (prev) prev.classList.remove('active');
    if (idx>=0 && chunks[idx]){
      var el = transcriptEl.querySelector('.chunk[data-idx="'+idx+'"]');
      if (el){
        el.classList.add('active');
        pageLabel.textContent = "PAGE " + chunks[idx].page + " / " + doc.numPages;
        if (scroll && followText){
          // Scroll only the transcript container, not the whole page
          var top = el.offsetTop - transcriptEl.clientHeight*0.35;
          transcriptEl.scrollTo({top: Math.max(0,top), behavior:'smooth'});
        }
      }
    }
  }
  function updateProgressUI(){
    if (!doc){ return; }
    var total = totalSeconds(), el = elapsedSeconds();
    var pct = total>0 ? Math.min(100, (el/total)*100) : 0;
    seekFill.style.width = pct+"%";
    seekThumb.style.left = pct+"%";
    seekEl.setAttribute('aria-valuenow', Math.round(pct));
    timeElapsed.textContent = fmt(el);
    timeTotal.textContent = fmt(total);
    timeRemaining.textContent = "−"+fmt(Math.max(0,total-el))+" remaining";
    metaDuration.textContent = "≈ " + fmt(total) + " at " + rate + "×";
    var idx = chunkIndexForWord(Math.min(currentWord, doc.totalWords-1));
    if (idx !== currentChunkIdx && isPlaying){ /* boundary-driven highlight handled in speak */ }
    if (!isPlaying) pageLabel.textContent = "PAGE " + (chunks[idx]?chunks[idx].page:1) + " / " + doc.numPages;
    // Keep highlight in sync when seeking while stopped
    if (!isPlaying){
      var activeEl = transcriptEl.querySelector('.chunk.active');
      var activeIdx = activeEl ? parseInt(activeEl.dataset.idx,10) : -1;
      if (activeIdx !== idx) highlightChunk(idx,false);
    }
  }

  // Controls wiring
  playBtn.addEventListener('click', function(){
    if (!doc) return;
    if (isPlaying && !isPaused) pause();
    else {
      // If pause-fallback was used, speechSynthesis.paused is false — just speak
      if (window.speechSynthesis && speechSynthesis._musePauseFallback){ speechSynthesis._musePauseFallback=false; speakFromWord(currentWord); return; }
      play();
    }
  });
  back15Btn.addEventListener('click', function(){ skipSeconds(-15); });
  fwd15Btn.addEventListener('click', function(){ skipSeconds(15); });
  restartBtn.addEventListener('click', function(){ if(!doc) return; if(isPlaying) speakFromWord(0); else seekToWord(0,false); });
  stopBtn.addEventListener('click', function(){ stopPlayback(true); nowPlayingLabel.textContent="READY"; });

  speedGroup.addEventListener('click', function(e){
    var btn = e.target.closest('.speed-btn'); if(!btn) return;
    rate = parseFloat(btn.dataset.rate);
    speedGroup.querySelectorAll('.speed-btn').forEach(function(b){ b.classList.toggle('active', b===btn); });
    updateProgressUI();
    if (isPlaying && !isPaused) restartFromWord(currentWord);
    else if (isPaused){ utteranceSeq++; speechSynthesis.cancel(); isPaused=false; isPlaying=false; updatePlayUI(); nowPlayingLabel.textContent="READY"; liveDot.classList.remove('on'); }
  });

  followBtn.addEventListener('click', function(){
    followText = !followText;
    followBtn.classList.toggle('active', followText);
    followBtn.setAttribute('aria-pressed', String(followText));
  });

  // Seek bar: click / drag
  var seeking=false;
  function seekFromEvent(e){
    var rect = seekEl.getBoundingClientRect();
    var x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    var frac = Math.max(0, Math.min(1, x/rect.width));
    if (doc) seekToWord(Math.floor(frac*doc.totalWords), isPlaying && !isPaused);
  }
  seekEl.addEventListener('pointerdown', function(e){ seeking=true; seekEl.setPointerCapture(e.pointerId); seekFromEvent(e); });
  seekEl.addEventListener('pointermove', function(e){ if(seeking) seekFromEvent(e); });
  seekEl.addEventListener('pointerup', function(){ seeking=false; });
  seekEl.addEventListener('keydown', function(e){
    if (e.key==='ArrowRight'){ e.preventDefault(); skipSeconds(15); }
    if (e.key==='ArrowLeft'){ e.preventDefault(); skipSeconds(-15); }
  });

  copyTextBtn.addEventListener('click', async function(){
    if (!doc) return;
    try{ await navigator.clipboard.writeText(doc.fullText); copyTextBtn.textContent="Copied ✓"; }
    catch(e){ copyTextBtn.textContent="Copy failed"; }
    setTimeout(function(){ copyTextBtn.textContent="Copy text"; }, 1600);
  });

  // Keyboard shortcuts (ignore when typing in a field)
  document.addEventListener('keydown', function(e){
    if (!doc) return;
    var tag = (e.target && e.target.tagName) || "";
    if (tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT') return;
    if (e.code==='Space' && tag!=='BUTTON'){ e.preventDefault(); playBtn.click(); }
    else if (e.key==='ArrowRight' && !e.metaKey && !e.ctrlKey){ /* only when seek not focused handled above; global: */ if(document.activeElement!==seekEl){ skipSeconds(15); } }
    else if (e.key==='ArrowLeft' && !e.metaKey && !e.ctrlKey){ if(document.activeElement!==seekEl){ skipSeconds(-15); } }
  });

  // Keep Chrome long-session TTS alive: periodic resume while playing
  setInterval(function(){
    if (isPlaying && !isPaused && 'speechSynthesis' in window && speechSynthesis.speaking && !speechSynthesis.paused){
      // Chrome bug workaround: nudge resume
      try{ speechSynthesis.resume(); }catch(e){}
    }
  }, 10000);

  window.addEventListener('beforeunload', function(){ if('speechSynthesis' in window) speechSynthesis.cancel(); });

  if (!('speechSynthesis' in window)){
    showError("This browser doesn't support text-to-speech. Try Chrome, Edge, or Safari to use the reader.");
    playBtn.disabled = true;
  }
})();
