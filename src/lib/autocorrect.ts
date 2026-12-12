import type { ProperNouns } from './casing';
import { blockOf } from './editorUtils';
import { looksLikeCode } from './code';
import { autoFix } from './spelling';

/** Prefixes that are part of a word, not a word of their own. */
const ABBREVIATIONS = new Set(['dr', 'mr', 'mrs', 'ms', 'prof', 'st', 'jr', 'sr', 'vs']);

/**
 * Corrections applied the moment a word is finished, the way a word
 * processor's AutoCorrect does it. Everything runs locally from these tables:
 * no dictionary service, no network.
 *
 * Format is one `wrong right` pair per line, so an apostrophe and a space both
 * work in the right-hand column.
 */
const TABLE = `
teh the
hte the
adn and
nad and
thsi this
taht that
htat that
waht what
whcih which
wich which
becuase because
becasue because
beacuse because
becuse because
bacause because
bceuase because
recieve receive
recieved received
recieving receiving
reciever receiver
seperate separate
seperated separated
seperately separately
seperatly separately
definately definitely
definatly definitely
definetly definitely
occured occurred
occuring occurring
untill until
tommorow tomorrow
tomorow tomorrow
tommorrow tomorrow
wierd weird
freind friend
freinds friends
freindly friendly
beleive believe
beleived believed
belive believe
acheive achieve
acheived achieved
neccessary necessary
necesary necessary
neccessarily necessarily
accomodate accommodate
accomodation accommodation
adress address
adres address
arguement argument
calender calendar
comming coming
commitee committee
completly completely
completley completely
concious conscious
unconcious unconscious
dissapear disappear
embarass embarrass
embarassed embarrassed
enviroment environment
existance existence
familar familiar
familliar familiar
finaly finally
finnaly finally
fourty forty
goverment government
grammer grammar
greatful grateful
gratefull grateful
happend happened
happines happiness
immediatly immediately
imediatly immediately
imediately immediately
independant independent
independance independence
intresting interesting
intrest interest
intrested interested
knowlege knowledge
langauge language
libary library
lisence license
maintainance maintenance
maintenence maintenance
managment management
mispell misspell
mispelled misspelled
neice niece
noticable noticeable
noticably noticeably
occassion occasion
occassionally occasionally
occaison occasion
occationally occasionally
occurence occurrence
occurance occurrence
oppurtunity opportunity
oppurtunities opportunities
paralel parallel
paralell parallel
percieve perceive
percieved perceived
perceieve perceive
persistant persistent
posession possession
prefered preferred
prefering preferring
publically publicly
questionaire questionnaire
reccomend recommend
recomend recommend
reccommend recommend
recomendation recommendation
refered referred
referal referral
relevent relevant
irrelevent irrelevant
religous religious
remeber remember
rember remember
restaraunt restaurant
restarant restaurant
resturant restaurant
scedule schedule
shedule schedule
schedual schedule
similiar similar
sincerly sincerely
speach speech
succesful successful
sucessful successful
succesfully successfully
suprise surprise
surprize surprise
surprized surprised
tendancy tendency
therefor therefore
therfor therefore
threshhold threshold
truely truly
unecessary unnecessary
unneccessary unnecessary
unfortunatly unfortunately
unfortunatley unfortunately
unfourtunately unfortunately
unfortunatelly unfortunately
usualy usually
vacume vacuum
vaccum vacuum
vehical vehicle
writeing writing
writting writing
writen written
begining beginning
buisness business
busines business
chnage change
develpment development
decsion decision
descision decision
desicion decision
diferent different
diffrent different
difficut difficult
documnet document
docment document
excelent excellent
excercise exercise
excersize exercise
experiance experience
explaination explanation
famliy family
feild field
foriegn foreign
fuction function
generaly generally
guarentee guarantee
garantee guarantee
hierachy hierarchy
heirarchy hierarchy
impliment implement
interupt interrupt
lenght length
marraige marriage
mesage message
millenium millennium
minumum minimum
moniter monitor
offical official
officialy officially
oppinion opinion
orginal original
orignal original
origional original
outragous outrageous
peice piece
peices pieces
perfomance performance
perfom perform
perhapse perhaps
prehaps perhaps
posible possible
possable possible
posibilty possibility
priviledge privilege
privledge privilege
probaly probably
propably probably
proffesional professional
profesional professional
profesor professor
prominant prominent
quikly quickly
realy really
referance reference
refference reference
refrence reference
reguardless regardless
responsibilty responsibility
rythm rhythm
sence sense
sentance sentence
somthing something
someting something
sory sorry
stategy strategy
stoped stopped
stoping stopping
strenght strength
sucess success
succes success
sumary summary
supercede supersede
suport support
supprt support
tounge tongue
understant understand
unusuall unusual
useing using
vegtable vegetable
vegatable vegetable
verison version
yaer year
accross across
actualy actually
agressive aggressive
alreay already
alredy already
alwasy always
anual annual
apparant apparent
apropriate appropriate
athough although
attatch attach
avaliable available
availible available
basicaly basically
beatiful beautiful
beautifull beautiful
befor before
beleif belief
betwen between
bizzare bizarre
briliant brilliant
camara camera
carreer career
catagory category
cauhgt caught
certian certain
challange challenge
cheif chief
choise choice
cieling ceiling
clasic classic
collegue colleague
comision commission
commited committed
comparision comparison
compatable compatible
conection connection
confussing confusing
congradulations congratulations
containg containing
continous continuous
controll control
corespond correspondence
corprate corporate
coudl could
critisism criticism
currenly currently
demostrate demonstrate
deparment department
dependance dependence
desireable desirable
desparate desperate
diffrence difference
dilema dilemma
disapoint disappoint
disasterous disastrous
discribe describe
discription description
distingish distinguish
donig doing
doubtfull doubtful
effecient efficient
eficient efficient
eightteen eighteen
eleminate eliminate
emergance emergence
enchance enhance
enought enough
equiptment equipment
especialy especially
exagerate exaggerate
excede exceed
expence expense
exsist exist
extreem extreme
facinating fascinating
feasable feasible
ficticious fictitious
finantial financial
flourescent fluorescent
forcast forecast
fortunatly fortunately
fufill fulfill
fundemental fundamental
furture future
genious genius
giude guide
gorgous gorgeous
gratefuly gratefully
guidline guideline
habbit habit
harrass harass
heigth height
hesistate hesitate
hopefull hopeful
humourous humorous
hygeine hygiene
ignorence ignorance
illegaly illegally
imigrant immigrant
implyed implied
incidently incidentally
inconvienience inconvenience
increadible incredible
infinate infinite
influencial influential
inital initial
initally initially
insistant insistent
insted instead
intead instead
inteligence intelligence
intergrate integrate
intermitent intermittent
interveiw interview
introduceing introducing
inviteing inviting
irresistable irresistible
jist gist
labratory laboratory
legitamate legitimate
lesure leisure
liason liaison
lieing lying
likelyhood likelihood
literaly literally
manouver maneuver
meantion mention
medeval medieval
memorandom memorandum
miniture miniature
miscellanous miscellaneous
mutualy mutually
negociate negotiate
neigbour neighbour
nieghbor neighbor
nickle nickel
nineth ninth
ninty ninety
nucular nuclear
obediance obedience
obselete obsolete
obssesed obsessed
ommited omitted
oponent opponent
opose oppose
optomistic optimistic
orginize organize
overwelming overwhelming
particulary particularly
pavillion pavilion
peom poem
perferably preferably
permenant permanent
perminant permanent
perogative prerogative
perosn person
perscription prescription
personel personnel
persue pursue
phenomonon phenomenon
philosphy philosophy
playwrite playwright
poeople people
poeple people
postion position
potatos potatoes
practicioner practitioner
practioner practitioner
pregancy pregnancy
prepair prepare
preperation preparation
presance presence
presedent president
presense presence
prestiage prestige
presumibly presumably
probablity probability
procede proceed
programable programmable
pronounciation pronunciation
propoganda propaganda
pumkin pumpkin
pursueing pursuing
quaranteen quarantine
reconize recognize
repitition repetition
representitive representative
resistence resistance
resouce resource
resourses resources
respectfull respectful
respondant respondent
retreive retrieve
reverance reverence
ridiculus ridiculous
saftey safety
senario scenario
sentinal sentinel
seriosly seriously
servent servant
severly severely
shiping shipping
siting sitting
situtation situation
skillfull skillful
somone someone
sophmore sophomore
specimine specimen
speachless speechless
sponser sponsor
spontanious spontaneous
statment statement
studing studying
submited submitted
substancial substantial
suceed succeed
sufficent sufficient
surounded surrounded
surveilence surveillance
swich switch
symetrical symmetrical
tatoo tattoo
terrable terrible
thier their
thouroughly thoroughly
throught through
tradgedy tragedy
tranfer transfer
transmition transmission
tution tuition
unathorized unauthorized
unavailible unavailable
unforgetable unforgettable
univeristy university
unoffical unofficial
unpleasent unpleasant
unproffesional unprofessional
unstopable unstoppable
unuseable unusable
upcomming upcoming
usefull useful
valuble valuable
versitile versatile
villian villain
vincinity vicinity
violance violence
virtous virtuous
visable visible
vison vision
voulme volume
whith with
withold withhold
withing within
wittness witness
wonderfull wonderful
yatch yacht
yeild yield
payed paid
alot a lot
dont don't
cant can't
wont won't
isnt isn't
arent aren't
wasnt wasn't
werent weren't
didnt didn't
doesnt doesn't
couldnt couldn't
shouldnt shouldn't
wouldnt wouldn't
hasnt hasn't
havent haven't
hadnt hadn't
aint ain't
mustnt mustn't
neednt needn't
im I'm
ive I've
youre you're
theyre they're
weve we've
youve you've
theyve they've
thats that's
whats what's
wheres where's
theres there's
heres here's
hes he's
shes she's
whos who's
hows how's
`;

const CORRECTIONS = new Map<string, string>();
for (const line of TABLE.trim().split('\n')) {
  const [wrong, right] = line.trim().split(/\s+/);
  if (wrong && right) CORRECTIONS.set(wrong, right);
}

/**
 * Words that are only "its" by accident. "its" followed by one of these is
 * almost always a missing apostrophe; followed by a noun ("its name") it is
 * the possessive and stays put.
 */
const ITS_SIGNALS = new Set(
  `a an the not been being going gonna got have has had is was were just really very so too also
   always never still only probably actually time possible important hard easy ok okay fine good bad
   better best true false clear obvious worth called getting about like all no yes there here
   my your his her our their not only the same
   ready done over gone finished happening coming starting ending raining snowing cold hot warm late
   early broken working mine yours ours theirs hers great amazing awful terrible weird funny correct
   wrong fair safe impossible unclear yeah okay simple hard enough fine better worse`
    .split(/\s+/)
    .filter(Boolean),
);

const BOUNDARY = /[\s.,;:!?)"”’\]]/;
const WORD_CHAR = /[A-Za-z'’]/;
const TERMINAL = /[.!?…]/;

function wordBefore(value: string, end: number): { start: number; word: string } | null {
  let index = end;
  while (index > 0 && WORD_CHAR.test(value[index - 1])) index -= 1;
  if (index === end) return null;
  return { start: index, word: value.slice(index, end) };
}

function matchCase(source: string, fix: string): string {
  if (/^[A-Z]/.test(source) && /^[a-z]/.test(fix)) return fix[0].toUpperCase() + fix.slice(1);
  return fix;
}

function correctWord(
  word: string,
  next: string | null,
  terminal: boolean,
  names: ProperNouns,
): string | null {
  if (!word || word.length < 2) return null;
  // Anything already carrying an apostrophe is a contraction the user chose.
  if (word.includes("'") || word.includes('’')) return null;
  if (/\d/.test(word)) return null;

  const lower = word.toLowerCase();
  const capitalized = word[0].toUpperCase() + word.slice(1).toLowerCase();
  // Leave ALL CAPS and mixed-case words (acronyms, camelCase) alone.
  if (word !== lower && word !== capitalized) return null;
  // A name you have already written is not a misspelling.
  if (names.has(lower)) return null;

  const fix = CORRECTIONS.get(lower);
  if (fix) {
    const adjusted = matchCase(word, fix);
    return adjusted === word ? null : adjusted;
  }

  // Anything the table does not know goes to the dictionary.
  if (ABBREVIATIONS.has(lower)) return null;
  const spelled = autoFix(lower);
  if (spelled) {
    const adjusted = matchCase(word, spelled);
    return adjusted === word ? null : adjusted;
  }

  if (lower === 'its' && (terminal || (next && ITS_SIGNALS.has(next.toLowerCase())))) {
    return matchCase(word, "it's");
  }
  return null;
}

interface Edit {
  start: number;
  end: number;
  text: string;
}

/**
 * Correct the word just finished, plus the one before it when the new word
 * gives it context ("its" needs the next word before it can become "it's").
 * Returns true when the text node changed.
 *
 * `complete` checks the word the caret sits at the end of, for the Enter key:
 * a line ending is a word ending even though no space follows it.
 */
export function autocorrect(root: HTMLElement, names: ProperNouns, complete = false): boolean {
  const selection = window.getSelection();
  if (!selection || !selection.isCollapsed || selection.rangeCount === 0) return false;

  const node = selection.anchorNode;
  if (!node || node.nodeType !== Node.TEXT_NODE || !root.contains(node)) return false;
  const parent = (node as Text).parentElement;
  if (!parent || parent.closest('code, pre, a[href^="http"]')) return false;

  // Never touch a line of code.
  const block = blockOf(parent, root);
  if (block && looksLikeCode(block)) return false;

  const original = node.nodeValue ?? '';
  const offset = selection.anchorOffset;
  if (!original || offset === 0) return false;
  const boundary = original[offset - 1] ?? '';
  const ended = BOUNDARY.test(boundary);
  if (!ended) {
    if (!complete) return false;
    // Still typing: the word carries on past the caret.
    if (/[A-Za-z'’]/.test(original[offset] ?? '')) return false;
  }

  const first = wordBefore(original, ended ? offset - 1 : offset);
  if (!first) return false;

  const edits: Edit[] = [];
  const firstFix = correctWord(first.word, null, ended && TERMINAL.test(boundary), names);
  if (firstFix)
    edits.push({ start: first.start, end: first.start + first.word.length, text: firstFix });

  let index = first.start;
  while (index > 0 && /\s/.test(original[index - 1])) index -= 1;
  if (index < first.start) {
    const second = wordBefore(original, index);
    if (second) {
      const secondFix = correctWord(second.word, first.word, false, names);
      if (secondFix)
        edits.push({ start: second.start, end: second.start + second.word.length, text: secondFix });
    }
  }

  const allowed = edits.filter(
    (edit) => edit.text !== original.slice(edit.start, edit.end),
  );
  if (allowed.length === 0) return false;

  let value = original;
  let caret = offset;
  for (const edit of [...allowed].sort((a, b) => b.start - a.start)) {
    value = value.slice(0, edit.start) + edit.text + value.slice(edit.end);
    caret += edit.text.length - (edit.end - edit.start);
  }

  node.nodeValue = value;
  selection.collapse(node, Math.max(0, Math.min(caret, value.length)));
  return true;
}
