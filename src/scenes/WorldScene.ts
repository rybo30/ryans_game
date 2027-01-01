import { awardBadges, badgePage, flattenedTown, NO_BADGES, tally, tallyEvents, withPastHits, type BadgeCount, type BadgeState } from '../badges/badges';
import { drawTrace } from '../entities/traceArt';
import { gossipFrom, hintsIn, REACTIONS } from '../npc/gossip';
import { paperFor } from '../npc/newspaper';
import { tracesIn, type Trace } from '../npc/traces';
import { businessWord } from '../simulation/farmSimulation';
import * as Phaser from 'phaser';
import { Conversation, type ChoiceOption } from '../dialogue/Conversation';
import type { BattleState } from '../battle/battle';
import { afterDefence, defenderAgainst, seenOff, threatStake, type ThreatAct } from '../simulation/playerFights';
import { boardCreature, boardedCreatures, fetchCreature, playerKennel, keepLegendary, sendToKennel } from '../simulation/playerKennel';
import { isKnockedOut, outsideBattleMove, type Creature } from '../creatures/creature';
import { getSpecies, HYBRIDS } from '../creatures/creatures';
import { playPowerEffect } from '../entities/powerEffects';
import { ensureCharacterTextures, redrawCharacterTextures } from '../entities/character';
import { NpcSprite } from '../entities/NpcSprite';
import { Player } from '../entities/Player';
import { SpeechBubble } from '../entities/SpeechBubble';
import { WildCreatureSprite } from '../entities/WildCreatureSprite';
import { healGround, scarsFrom, unrememberedScars, type Scar } from '../world/groundHealing';
import { rebuildWalls, wallsBroken } from '../world/wallRepair';
import { DirectionInput, KEY_DIRECTIONS } from '../input/DirectionInput';
import { NEARBY_RULES, peopleToShow, tooFarToDraw } from '../npc/nearby';
import { conversationFor, mostNotableNews, recordConversation, starterChosenLines, type NpcState } from '../npc/npc';
import { NPCS } from '../npc/npcs';
import { appearanceFor, occupationFor, spotsNear, townsfolkFor } from '../npc/townsfolk';
import { isNearView } from '../entities/bubblePlacement';
import { partyNeedsHealing,
  anotherStarter,
  chooseStarter,
  addToParty,
  createPlayerState,
  fighterIndex,
  hasStarter,
  healParty,
  isPartyFull,
  updatePartyCreature,
  type PlayerState,
} from '../player/playerState';
import { downloadSave, pickSaveFile } from '../save/backup';
import { parseSave, SAVE_VERSION, savedGrid, type SaveData } from '../save/saveData';
import { isDone, markDone, newStory, type StoryState } from '../story/storyState';
import type { CharacterAppearance } from '../world/appearance';
import { DEFAULT_PLAYER, lookOf, newForm, type MadeCharacter } from '../player/character';
import { gameStore, type GameStore } from '../save/gameStore';
import { SUBPLOTS } from '../story/subplotDeck';
import { afterBeat, dropStaleTale } from '../story/wStory';
import { W_STORIES } from '../story/wStoryDeck';
import { applyEffects, foesFor, rememberSubplot, type Fight } from '../story/subplots';
import { SubplotStage } from './SubplotStage';
import { deleteSave, loadGame, savedGameLabel, saveGame } from '../save/storage';
import { savingsOf } from '../simulation/bankSimulation';
import { isPlayer, knownAs, PLAYER_ID, townOfBuilding } from '../simulation/people';
import {
  askForJob,
  buyBargain,
  buyBusiness,
  buyOnLoan,
  buyShare,
  wreckBusinesses,
  demandCut,
  forceSale,
  demandJob,
  extort,
  foundGang,
  fullGangName,
  GANG_NAME_MAX,
  gangNameProblem,
  joinTheirGang,
  leaveJob,
  mobUpAnswer,
  recruit,
  rob,
  sellTo,
  suggestedGangName,
  takeOffer,
  withPlayer,
  workplaceOf,
} from '../simulation/playerActions';
import { bidMenu, noBidsLine, readSellChoice, sellMenu, sellReplyLine, type SellChoice } from '../npc/sellMenu';
import {
  buildingList,
  buildingPayMenu,
  buildingReply,
  buildingSaleReply,
  buildingTermMenu,
  myBuildingMenu,
  myBuildingsMenu,
  readBuildingChoice,
  rentReply,
  sellBuildingMenu,
  type BuildingChoice,
} from '../npc/buildingMenu';
import { advertsMenu, bargainReply, bargainsMenu, bribeAmountMenu, bribeGangMenu, campaignMenu, campaignReply, electionChoiceId, readElectionChoice, type ElectionChoice } from '../npc/electionMenu';
import {
  presidentAdvertsMenu,
  presidentGangsMenu,
  presidentialNews,
  presidentMenu,
  presidentOfferMenu,
  presidentReply,
  presidentTaxesMenu,
  presidentTaxMenu,
  setPlayerTax,
  readPresidentChoice,
  type PresidentChoice,
} from '../npc/presidentMenu';
import { offerGang, runForPresident, setPresidentialAds } from '../simulation/presidentialElection';
import { keepSeat, playerSeats, setAds, setBribe, setStanding, type CampaignProblem } from '../simulation/playerElection';
import { mediaMenu, mediaReply, readMediaChoice } from '../npc/mediaMenu';
import { cleanPlayerName } from '../simulation/playerMedia';
import { withCreatures } from '../simulation/creatureOwnership';
import { betReply, buyCreatureReply, buyReply, creaturePanel, FETCH_PAGE_SIZE, fighterForKey, kennelReply, pitReply, sellReply, useReply, vetReply, type CreaturePanelView } from '../npc/creaturePanel';
import { adjustStake, challengeFor, pitIn, placeBet, settleChallenge } from '../simulation/playerPit';
import { BET_RULES } from '../simulation/pitSimulation';
import { buyFromStore, sellToStore } from '../simulation/playerCreatureTrade';
import { healAtVet } from '../simulation/playerVet';
import { buyBlackMarketGood, buyItem, giveTreat, storeIn, usedItem, useOnParty, type CareId } from '../simulation/playerStore';
import { goodsForSaleMenu, goodsReplyLines } from '../npc/playerTalk';
import { itemInfoLine, itemsPanelMenu, readItemChoice, treatMenu, treatReply, type ItemChoice } from '../npc/itemsPanel';
import { readShopChoice, shopMenu, type Counter } from '../npc/shopMenu';
import { isFull, readPickerChoice, teachCreatureMenu, teachForgetMenu, teachMoveMenu, teachRefusalLine, type PickerChoice } from '../npc/goodsPicker';
import { TEACHING_GOODS, useTeachingGood, type TeachPick } from '../simulation/playerStore';
import { inMoney, useEconomy, type EconomyId } from '../config/realAmerica';
import { countOf, FOOD_IDS, HEAL_IDS, type FoodId, type ItemId } from '../creatures/items';
import { experienceFor, experienceToLevel, gainExperience } from '../creatures/experience';
import { buyBuilding, sellBuildingTo, setRent, takeBuildingOffer } from '../simulation/landlord';
import { isOpenableBuilding, openBusiness } from '../simulation/storefrontOpening';
import { firmsMenu, developReply, plotMenu, woodsMenu, readDevelopChoice, type DevelopChoice } from '../npc/developMenu';
import { canOnlyGrowUp, plotAt, startDevelopment } from '../simulation/playerDevelop';
import { businessPayMenu, businessTermMenu, doorMenu, emptyBuildingName, floorsMenu, highRiseOf, homeMenu, openingMenu, openingReply, readStorefrontChoice, storefrontMenu, storefrontPayMenu, type DoorService, type StorefrontChoice } from '../npc/storefrontMenu';
import type { WorldBuilding } from '../world/worldMap';
import { bankruptMenu, businessMenu, closeMenu, cutMenu, manageReply, priceMenu, readManageChoice, runMenu, wageMenu, type ManageChoice } from '../npc/manageMenu';
import { advertise, closeBusiness, declareBankruptcy, hireByHand, letGoByHand, setCut, setPrice, setWage, staffByManager, type ManageOutcome } from '../simulation/management';
import {
  approachChoices,
  approachLine,
  buyReplyLines,
  demandCutReplyLines,
  forceSaleReplyLines,
  OFFER_QUESTION,
  offerChoices,
  demandReplyLines,
  extortReplyLines,
  foundedLines,
  jobReplyLines,
  leaveReplyLines,
  mobUpReplyLines,
  notFoundedLines,
  panicLines,
  loanReplyLines,
  payChoices,
  payQuestion,
  termChoices,
  termQuestion,
  readPlayerTalkChoice,
  robReplyLines,
  THREAT_QUESTION,
  threatChoices,
  type PlayerTalkChoice,
} from '../npc/playerTalk';
import { newSeed } from '../simulation/random';
import {
  advanceTime,
  createWorldState,
  DAY_LENGTH_MS,
  describeWorldEvent,
  endDay,
  isNewsworthy,
  latestDayEventsFor,
  type WorldEvent,
  type WorldState,
} from '../simulation/world';
import { directionToward } from '../world/direction';
import { inflateRect, interactionPoint, rectContains } from '../world/interaction';
import type { BuildingSite } from '../simulation/constructionSimulation';
import { beingCleared } from '../simulation/treeCompanies';
import { buildingById, buildingsInWorld, clearingTiles, emptyPlotTiles, gateOf, PLAYER_SPAWN, plotBuildingTiles, plotSiteTiles, floorsOf, readFloorsSiteId, readFloorUnitId, RESERVE_LAYOUT, TOWNS, WORLD_BUILDINGS, WORLD_DOCKS, WORLD_LAYOUT, WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';
import { ShipTraffic } from '../entities/ShipTraffic';
import { RESERVES } from '../world/reserves';
import { UNDERGROUND } from '../world/worldSquares';
import { buildingColour, buildingSign, isPlayersBuilding, kindInfo, signWithFloors, MAP_FAMILIES, mapLegend, type MapFamily } from '../npc/buildingLabels';
import { townPanel } from '../npc/mapTownList';
import { townStatsPanel } from '../npc/townStatsPanel';
import { coupMenu, gangMenu, gangPage, leanMenu, leanReply, ordersMenu, readOrdersChoice, type OrdersChoice } from '../npc/gangPage';
import { bossToTopple, coupFoes, endCoup, leanOn, standInGang } from '../simulation/playerGang';
import { goodsLine } from '../simulation/jokeGoods';
import { gangMap } from '../npc/gangMap';
import { cantFight, helpMenu, joinMenu, targetsMenu, warConcerns, warFightNews, warMenu, type WarChoice } from '../npc/warMenu';
import { askForHelp, buyOff, concernsPlayer, endWarFight, payToBeSpared, playerDeclares, playerJoins, playersWar, warFoes } from '../simulation/playerWar';
import { gangLedByPlayer, giveOrders } from '../simulation/gangBoss';
import { gangOf, rollDice } from '../simulation/playerActions';
import type { Defender } from '../simulation/playerFights';
import { allTownStats } from '../simulation/townStats';
import { homeArt, homeArtKey, onlyStanding, ruinedHomeArt } from '../entities/homeArt';
import { buildingArt, colosseumArt, ROOF_COLOURS, roofLook, wreckedBuildingArt, type RoofKind } from '../entities/buildingArt';
import { blast, blastRadius } from '../world/destruction';
import { parseAsciiMap, SOLID_TILES, TILE, TILE_SIZE, toAsciiMap, type TileId } from '../world/tiles';
import { emptyLabelOf, portfolioLines, portfolioOf } from '../simulation/portfolio';
import { canSeeWild, pickWildSpecies, WILD_SPAWNS, wildStats, type WildSpawn } from '../world/wildCreatures';
import { CAVE_LINKS } from '../world/caves';
import { LEVEL_LINKS } from '../world/levels';
import { MINE_LINKS } from '../world/mine';
import type { BattleSceneData } from './BattleScene';
import { TILESET_KEY } from './BootScene';
import { beatenLines, beatingLines, demandChoices, demandLine, handoutNotice, signedLines, UPRISING_SCENE, uprisingScene } from '../npc/uprisingLines';
import { haltChoices, haltLines, inSight, ownedUpLines, POLICE_LINES, watchedLine } from '../npc/officerLines';
import { afterOfficerFight, caughtDoing, isInPocket, offerBribe, officersTeam, ownUp, type Caught } from '../simulation/playerPolice';
import { ambushed, ASSASSIN_RULES, carryOut, caughtInTheAct, contractsIn, hire, hitTeam, killed, sawOff, stripPlayer, type Contract } from '../simulation/assassins';
import { relationshipsPage } from '../npc/relationshipsPage';
import { beatenLines as hitmanBeatenLines, confrontMenu, DEED, HIRED_LINES, hitMenu, hitPriceMenu, STREET, strippedLines, takenLines, whereToFind, workMenu } from '../npc/hitmanLines';
import { playersJob, takeOn, targetsTeam, warnTarget } from '../simulation/playerHits';
import { HitmanStage } from './HitmanStage';
import { AuctionStage } from './AuctionStage';
import { RanchStage } from './RanchStage';
import { AVENGER_SAYS, avengerMenu } from '../npc/avengerLines';
import { answerAvenger, avengersIn, type Avenger } from '../simulation/avengers';
import { AvengerStage } from './AvengerStage';
import { floatOff } from './floatOff';
import { beatMob, isMobOut, mobFrom, mobTeam, signOver } from '../simulation/uprising';
import { collectorsTeam, endDefence, endRescue, heldBy, recallGuard, rescueTeam, stationGuard, stolenGuards } from '../simulation/stolenGuards';
import { guardMenu, stationReply } from '../npc/manageMenu';
import { planVisits, type VisitScript } from '../npc/gangVisits';
import { DailyLife } from './DailyLife';
import { GangVisits, isNear } from './GangVisits';
import { StoryStaging } from './StoryStaging';
import { died, freshStartObjective, hasFreshStarter, isDead, WAKING, wokeUp, wantsStarter } from '../story/freshStart';
import { LEADER_PACE, leadStep, type LeadStep } from '../npc/leading';
import {
  atTheHideout,
  beatGangMember,
  CHAPTER_3_BEATS,
  chapter3Hideout,
  checkChapter3End,
  chapter3Objective,
  HIDEOUT_AGAIN_SCENE,
  isChapter3Scene,
  isGangId,
  nextChapter3Scene,
  nextGangFighter,
  answerWolfJob,
  noteChapter3Cast,
  noteWolfJob,
  wolfJobQuestion,
  WOLVES_ID,
  playedChapter3Scene,
} from '../story/makingConnections';
import { DIMMY, GANG_NAME, WEIR_WOLVES } from '../story/chapter3Lines';
import { OLD_CATCHER } from '../story/chapter4Lines';
import { chapter4Objective, checkChapter4End, isChapter4Scene, nextRumourScene, playedChapter4Scene } from '../story/powerAndProsperity';
import { CLAW_AND_ORDER, DUCHESS, GANG_SURE_LABELS, GANG_SURE_PROMPT, PRECIOUS, SIDE_LABELS, SIDE_PROMPT, SPARE_POLITICIAN, TOWN_HALL_GANG } from '../story/chapter5Lines';
import {
  bringDownTownHall,
  duchessWaits,
  endIfInterrupted,
  hostages,
  HOSTAGES_DRAWN,
  hostageSpriteId,
  isTownHallScene,
  nextTownHallScene,
  playedTownHallScene,
  takeSide,
  TOWN_HALL_SCENES,
  townHallState,
} from '../story/townHallChoice';
import {
  applyStrike,
  BARGAINS_EXPLAINED_BEAT,
  boughtBargain,
  CHAPTER_5_BEATS,
  chapter5Objective,
  guardsInTownHall,
  heldTownHall,
  isHallGuard,
  isStrikeScene,
  nextStrikeScene,
  noteChapter5,
} from '../story/townHall';
import { HOLLOW_LINKS, withHollows } from '../world/legendHollows';
import { isInHall, isInRanch, MUSEUM_DOOR, MUSEUM_PARKING, onRanch, RANCH_DESK, RANCH_ENTRANCE, RANCH_EXIT, RANCH_MIDDLE, RANCH_RINGS, RANCH_SIZE, RANCH_TANKS, ranchTiles, withRanch } from '../world/ranchMap';
import {
  beatRanchHand,
  decideGranny,
  flattenChoices,
  flattenLook,
  flattenRanch,
  grannyWaits,
  handsOnRanch,
  isRanchHand,
  isRanchOpen,
  isRanchScene,
  lostToSuits,
  machinesRun,
  hallStares,
  hatchAsks,
  isMasked,
  nextRanchHand,
  saidPassword,
  unmask,
  nextRanchScene,
  papersLines,
  papersWait,
  playedRanchScene,
  ranchObjective,
  ranchState,
  readPapers,
  startsSuitsFight,
  suitsFight,
  type GrannyFate,
} from '../story/ranch';
import * as Ranch from '../story/ranchLines';
import { AFTERWARDS, ANSWERS, CAUGHT, PATCH_UP, RESEARCHER_JOB, RESEARCHER_MENU_TITLE, WAITING } from '../story/chapter6Lines';
import {
  chapter6Line,
  chapter6Objective,
  firstLegendary,
  hasMetResearcher,
  isFirstCaught,
  legendaryCreature,
  meetingLines,
  metResearcher,
  RESEARCHER_ID,
  researcherOf,
  withResearcher,
} from '../story/firstLegendary';
import {
  allFourCaught,
  answeredTalk,
  caughtLegend,
  chapter7Objective,
  chatter,
  companionAlly,
  hasCompanion,
  legendsAsleep,
  sighted,
  sightingLines,
  talkDue,
  type Legend,
} from '../story/partnership';
import {
  beatLegendGuard,
  checkedUp,
  checkUpLines,
  gangInTheWayLines,
  legendGangOf,
  gangSightedLine,
  gangStillThereLine,
  legendGuardsLeft,
  guardSpots,
  isCheckedUp,
  isLegendGuard,
  legendGuardObjective,
} from '../story/legendGuards';
import { PATCHED_UP } from '../story/chapter7Lines';
import {
  beatSqueezer,
  dumplingLines,
  healingLine,
  isJuiceScene,
  isSqueezeId,
  juiceBar,
  juiceObjective,
  nextJuiceScene,
  nextSqueezer,
  noteJuiceBar,
  playedJuiceScene,
  startsSqueezeFight,
} from '../story/juiceGang';
import { DUMPLING, GRANNY_ID, JUICE_GANG } from '../story/juiceGangLines';
import {
  fiveLevel,
  foughtRival,
  isTournamentFighter,
  isTournamentScene,
  lastCrateLines,
  nextFighter,
  nextTournamentScene,
  playedTournamentScene,
  roundLine,
  showdownTeam,
  startsRound,
  startsShowdown,
  TOURNAMENT_BEATS,
  tournamentObjective,
  wonRound,
} from '../story/tournament';
import { ANNOUNCER, TOURNAMENT_FIGHTERS } from '../story/tournamentLines';
import {
  beatCrew,
  chapter8Objective,
  crewAboard,
  heardTuppence,
  isCrew,
  isFollowing,
  isPartyScene,
  isSubmarineUp,
  lagoonLines,
  LEAD_TILES,
  LED_AWAY,
  nextPartyScene,
  partied,
  reachedVan,
  rescuedLines,
  rodeVan,
  VAN_TILES_AWAY,
  vanWaits,
} from '../story/submarine';
import { AT_THE_LAGOON, CREW, HATCH_PROMPT, ON_THE_WAY, PASSENGERS, SOUP, TUPPENCE, VAN_PROMPT, VAN_RIDE } from '../story/chapter8Lines';
import {
  allFreed,
  beatGuard,
  COUNCIL_BUILDING,
  decideFate,
  endsChapter8,
  fateOf,
  fateQuestion,
  freeGroup,
  GROUP_SPOTS,
  groupsLeft,
  guardsLeft,
  isIslandGone,
  isIslandGuard,
  isIslandOpen,
  isIslandScene,
  islandObjective,
  isLaunchDue,
  launched,
  nextIslandScene,
  nuker,
  hostOf,
  groupOfHost,
  hostsBeaten,
  isIslandHost,
  isSold,
  BUYER,
  BUYERS_WALK,
  PATROLS,
  playedIslandScene,
  withNuker,
} from '../story/island';
import {
  ASHORE,
  ASHORE_WITH,
  FATE_LABELS,
  FATE_SPEAKER,
  FATE_SURE,
  FATE_SURE_LABELS,
  FLASK,
  AUCTIONEER,
  BLOCK_NOT_YET,
  BLOCK_PROMPT,
  BUYER_LEAVES,
  BUYER_PROMPT,
  FREED_BY_FIGHT,
  KEPT_PROMPT,
  KEPT_SEATS,
  PAVILION,
  PEN_PROMPT,
  SOLD,
  STRUCK,
  FREE_PROMPT,
  GROUPS,
  GUESTS,
  HELM_PROMPT,
  JETTY_PROMPT,
  NO_POWER_HERE,
  NO_POWER_YET,
  NUKE_CAPTIONS,
  SAILING_BACK,
  SAILING_OUT,
} from '../story/islandLines';
import { BISCUITS, COUNCIL, COUNCIL_DOOR_PROMPT, COUNCIL_INSIDE, GETAWAY, HIDEOUT_NOTICE, NO_POWER_IN_COUNCIL, POLICE_CHIEF, POLICE_FLASK } from '../story/chapter9Lines';
import {
  BEATS_WALKED,
  beatPursuer,
  CHAPTER_9_BEATS,
  chapter9Objective,
  guardsInCouncil,
  HIDEOUT,
  isChapter9Scene,
  isCouncilOpen,
  isManhunt,
  isOfficer,
  isPresidentialGuard,
  nextChapter9Scene,
  officersOut,
  playedChapter9Scene,
} from '../story/manhunt';
import { getMove } from '../creatures/moves';
import { BACK_AGAIN, ENDS_CHAPTER_9, FAMILIAR_EYES, OUT_OF_PLASTERS, PETS_LOST, TRY_AGAIN } from '../story/hybridLines';
import {
  foughtHybrids,
  hybridAlly,
  takenWords,
  hybridObjective,
  hybridsLeft,
  isHybridScene,
  nextHybridScene,
  playedHybridScene,
  startsHybridBattle,
} from '../story/hybrids';
import {
  backerMenu,
  buyRaceAds,
  raceAdvertsMenu,
  chapter10Objective,
  CLOUD_TOWNS,
  deskMenu,
  endingNotice,
  holdElection,
  inCloudRuins,
  isChapter10Scene,
  CHAPTER_10_BEATS,
  isRaceOn,
  isStoryOver,
  letCloudThrough,
  letGo,
  nextChapter10Scene,
  offerBacker,
  playedChapter10Scene,
  readRaceChoice,
  rivalSays,
  startRace,
  voteMenu,
  type RaceChoice,
} from '../story/presidentRace';
import {
  answerDebate,
  answerTown,
  CAMPAIGN_RULES,
  CAPITAL,
  debateMenu,
  decide,
  decisionMenu,
  endDebate,
  endTownDebate,
  gangTeam,
  isCampaignScene,
  isDebateDue,
  isDebateScene,
  isHeardScene,
  isTownDebateScene,
  nextCampaignScene,
  playedCampaignScene,
  rideMenu,
  rideTo,
  skipEmptyTowns,
  startCampaign,
  townDebateMenu,
  townDebateScene,
  townToDebate,
  townToDecide,
  townUnderWay,
  type CampaignContext,
  type Decided,
} from '../story/campaign';
import { CAMPAIGN_DRIVING, SETTLE_PROMPT, TOWN_DEBATE_PROMPT, type AnswerKind } from '../story/campaignLines';
import { bitten, endSide, endWinner, foughtLast, graysNotice, graysObjective, GRAYS_BEATS, GREY_IDS, isBiteDue, isBitten, isGraysScene, nextGraysScene, paled, pickSide, playedGraysScene, sideWaits, startsLastFight, unmasked } from '../story/grays';
import { lastAlly, lastFoes, type EndSide } from '../story/finalFight';
import { ALLY_NAME, BIGFOOT, CANT_KILL, COMMANDER, FOES_NAME, LANDING, LEAVING, NO_TEAM, OO, OPENING, SIDE_ASKS, SIDE_LABELS as END_LABELS, SIDE_SPEAKER, SURE, SURE_LABELS, SWINGLE } from '../story/graysLines';
import { RINGS as ISLAND_RINGS_SAY, RINGS_PROMPT as ISLAND_RINGS_PROMPT } from '../story/islandLines';
import { GraysStage } from './GraysStage';
import { CLOUD_OUT_TO_SEA, CLOUD_OVER, COUNTING, DESK_PROMPT } from '../story/chapter10Lines';
import { changed, giveBack, payRanchPrice, ranchPrice } from '../story/ranchPrice';
import { createHybridGlow } from '../entities/hybridGlow';
import { COUNCIL_ENTRANCE, COUNCIL_EXIT, COUNCIL_PETS, COUNCIL_RIVAL, COUNCIL_SEATS, isInChamber, isInCouncil, withCouncilRoom } from '../world/councilRoom';
import { AUCTION_BLOCK, COUNCIL_SEATS_KEPT, ISLAND_MIDDLE, ISLAND_RINGS, isInPavilion, isIslandPatch, PEN_GAP, islandTiles, JETTY, onIsland, seenFrom, withIsland } from '../world/islandMap';
import { isAboard, LAGOON_ARRIVAL, SUBMARINE_DOCK, SUBMARINE_ENTRANCE, SUBMARINE_HELM, SUBMARINE_LADDER, SUBMARINE_PASSENGERS, withSubmarine } from '../world/submarineRoom';
import {
  colosseumObjective,
  COLOSSEUM,
  COLOSSEUM_BEATS,
  honestLevel,
  isColosseumScene,
  juicingLines,
  lostAtColosseum,
  nextColosseumScene,
  playedColosseumScene,
  rivalName,
  rivalTeam,
  startsColosseumFight,
} from '../story/colosseum';
import { isAtTownHallBack, isInTownHall, TOWN_HALL_BEAST, TOWN_HALL_BOSS, TOWN_HALL_ENTRANCE, TOWN_HALL_HOSTAGES, TOWN_HALL_EXIT, withTownHall } from '../world/townHallRoom';

/** Every story-only character a scene can draw (the rival aside): Chapter 3's gang, Chapter 4's old catcher, Chapter 5's and 6's gangs and Chapter 7's tournament. */
/** How far the view pulls back to see the cloud over a town. */
const CLOUD_ZOOM = 0.55;
const STORY_CAST = [...WEIR_WOLVES, DIMMY, ...JUICE_GANG, ANNOUNCER, ...TOURNAMENT_FIGHTERS, TUPPENCE, ...CREW, ...COUNCIL, POLICE_CHIEF, OLD_CATCHER, ...CLAW_AND_ORDER, DUCHESS, SPARE_POLITICIAN, COMMANDER, OO, BIGFOOT, SWINGLE];
/** How long the player reads how the election went before the Greys turn up. */
const GRAYS_AFTER_MS = 9000;
import { applyEffect, nextOpeningScene, OPENING_BEATS, OPENING_CAST, skipOpening, type StagedScene } from '../story/martaOpening';
import { MARTA_ID } from '../simulation/playerVet';
import { answerOffer, applyDownfallEffect, giveLifeSavings, lifeSavings, nextDownfallScene, noteBusiness, type DownfallScene, type OfferAnswer } from '../story/playerDownfall';
import {
  applyBetrayal,
  nextBetrayalScene,
  noteMillwick,
  chapter2Objective,
  isRockBottomScene,
  metRival,
  nextKnucklesScene,
  nextRivalScene,
  noteArrival,
  notePitWin,
  noteThreats,
  playedBeat,
  RIVAL_ASKS_SCENE,
  RIVAL_ID,
  rivalOf,
  ROCK_BOTTOM_BEATS,
  CHAPTER_2_TOWN,
  CHAPTER_3_TOWN,
  withRival,
  type Objective,
} from '../story/rockBottom';
import type { RivalMenuData } from './CharacterScene';
import { chapter1Objective } from '../story/chapter1Goals';
import { asCaught, caughtGuardian, GUARDIAN, guardianCreature, guardianStands, guardianTiles, isMapOpen } from '../story/lagoonGuardian';
import { closedTownRoadblocks, edgesHold, laterTownRoadblocks, onTownEdge, roadblocksStanding, type Roadblock } from '../story/roadblocks';
import type { Side } from '../world/gates';
import { creatureTextureKey } from '../entities/creatureArt';
import { beatTrainer, spotsBeside, teamOf, TRAINER_ROADS, trainersOnRoad, type RoadTrainer } from '../story/roadTrainers';
import { findPath } from '../npc/dailyLife';
import type { UIScene } from './UIScene';
import { GAME_FONT } from '../config/font';

/** Camera zoom. 2x gives a chunky retro look at the 640x360 game size. */
/** e.g. "1 coin", "20 coins". */
const coinsText = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;

const ZOOM = 2;
/** The story's goal arrows draw above everything in the world. */
const OBJECTIVE_ARROW_DEPTH = 100_000;
/** How far down the screen (in screen pixels) the UI's top lines reach: goal arrows keep below it. */
const OBJECTIVE_TOP_CLEAR = 110;

/** Keys that talk to NPCs and advance dialogue. */
const INTERACT_KEYS = new Set(['Space', 'KeyE', 'Enter']);

/** How far in front of the player's feet to look for something to interact with. */
const INTERACT_REACH = 8;

/** Extra leeway around an NPC, so the player doesn't need pixel-perfect alignment. */
const INTERACT_MARGIN = 4;

/**
 * After a battle or a warning, ignore bumping into wild creatures for this
 * long. Timed with the game loop clock, which keeps running while this scene
 * is paused for a battle (the scene clock does not).
 */
const ENCOUNTER_COOLDOWN_MS = 1500;

/** Keys that open the creature power menu. */
const POWER_KEYS = new Set(['KeyQ']);
/** The council campaign: stand in your town's vote, and bribe a gang to supervise it (2026-12-08). */
const COUNCIL_KEYS = new Set(['KeyG']);

/** Keys that open the game menu (backups, new game). */
const MENU_KEYS = new Set(['Escape']);
const MAP_KEYS = new Set(['KeyM']);
const PORTFOLIO_KEYS = new Set(['KeyB']);
/** The town statistics (T). */
const STATS_KEYS = new Set(['KeyT']);
/** The gangs (K), and in that panel, a boss's orders (O). */
const GANG_KEYS = new Set(['KeyK']);
/** The badges. */
const BADGE_KEYS = new Set(['KeyJ']);
/** Who hates and likes the player, and who hates each other (in the businesses panel, R runs one). */
const RELATIONSHIP_KEYS = new Set(['KeyR']);
const ORDER_KEYS = new Set(['KeyO']);
/** Shouts that there's an assassin, with one on the screen (A walks left). */
const SHOUT_KEYS = new Set(['KeyH']);
/** In the businesses panel: put something up for sale. */
const SELL_KEYS = new Set(['KeyS']);
/** In the businesses panel: run one of them (price, wages, staff). */
const RUN_KEYS = new Set(['KeyR']);
/** In the businesses panel: buy a building in the town the player is in. */
const PROPERTY_KEYS = new Set(['KeyP']);
/** In the businesses panel: the player's own buildings (rents). */
const LANDLORD_KEYS = new Set(['KeyL']);
/** The creatures panel: the party, the vet, and what the player carries. */
const CREATURE_KEYS = new Set(['KeyC']);
/** In the creatures panel: L, then a number, makes that creature the lead. */
const LEAD_KEYS = new Set(['KeyL']);
/** In the businesses and creatures panels: scroll by a line, or a page. */
const SCROLL_KEYS: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10 };
/** In the creatures panel: take the party to the vet in this town. */
const VET_KEYS = new Set(['KeyV']);
/** In the creatures panel: buy an item at this town's creature store (1 for fire food ... 6 for a revive). */
const DIGIT_KEY_CODES = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9'];
/** In the creatures panel: the creature store's page for selling a creature, and for buying one. */
const SELL_CREATURE_KEYS = new Set(['KeyS']);
/** In the creatures panel: the kennel's page; on it, fetching boarded creatures back; and the next page of them. */
const KENNEL_KEYS = new Set(['KeyK']);
const FETCH_KEYS = new Set(['KeyF']);
/** F opens the fight night page at a pit (and closes it); E fights on it. */
const PIT_KEYS = new Set(['KeyF']);
const ENTER_FIGHT_KEYS = new Set(['KeyE']);
/** + and - change the pit stake by this many coins. */
const BET_STEP = 10;
const STAKE_UP_KEYS = new Set(['Equal', 'NumpadAdd']);
const STAKE_DOWN_KEYS = new Set(['Minus', 'NumpadSubtract']);
const NEXT_PAGE_KEYS = new Set(['KeyN']);
const BUY_CREATURE_KEYS = new Set(['KeyP']);
/** In the creatures panel: what the creature store sells. */
const GOODS_KEYS = new Set(['KeyG']);
/** The items panel: what the player carries, regular and black-market (2026-12-08; replaces the old H and R keys). */
const ITEMS_KEYS = new Set(['KeyU']);
/** In the businesses panel: pay a media company to clean up the player's image. */
const IMAGE_KEYS = new Set(['KeyI']);

/** The world map's colour for each kind of tile. */
const MAP_COLORS: Record<TileId, number> = {
  [TILE.GRASS]: 0x4f8f3a,
  [TILE.FLOWERS]: 0x5f9c45,
  [TILE.PATH]: 0xd8b47a,
  [TILE.TREE]: 0x24502a,
  [TILE.WATER]: 0x3b6fb6,
  [TILE.WALL]: 0xb04a3c,
  [TILE.SCORCHED]: 0x2e2620,
  [TILE.RUBBLE]: 0x7a6a5e,
  [TILE.FARMLAND]: 0x9c8a3e,
  [TILE.QUARRY]: 0x8c8c8c,
  [TILE.FENCE]: 0x9a7a4a,
  [TILE.LAVA]: 0xd9441f,
  [TILE.CLIFF]: 0x6f6a63,
  [TILE.WATERFALL]: 0x6fb8e0,
  [TILE.SAND]: 0xe8d49a,
  [TILE.SHALLOW]: 0x7cc4ea,
  [TILE.HOT_SPRING]: 0x5fd0c4,
  [TILE.BOULDER]: 0x8a8278,
  // Town Hall's inside looks like the forest it's hidden in.
  [TILE.MARBLE]: 0x24502a,
  [TILE.CARPET]: 0x24502a,
  [TILE.HALL_WALL]: 0x24502a,
  [TILE.DESK]: 0x24502a,
  [TILE.VOID]: 0x24502a,
  // And so does the submarine's.
  [TILE.DECK]: 0x24502a,
  [TILE.BULKHEAD]: 0x24502a,
  [TILE.PIPES]: 0x24502a,
};

/** Keys that open and close the town news panel. */
const NEWS_KEYS = new Set(['KeyN']);

/** How many recent events the town news panel lists. */
const NEWS_ENTRIES = 8;

/**
 * Development only: skips straight to the end of the current world day, so
 * the simulation can be tested without waiting.
 */
const SKIP_DAY_KEYS = new Set(['BracketRight']);

/**
 * The most game time a single frame can add to the world clock, so a long
 * stall (e.g. the browser freezing) doesn't fast-forward several days.
 */
const MAX_FRAME_MS = 1000;
/** How far off someone a story scene needs appears, in tiles, when they're further away than that. */
const STORY_APPROACH_TILES = 8;
/** How far the rival walks off after their scene before vanishing, in steps. */
const RIVAL_LEAVES_TILES = 14;
/** How often the story looks for a scene to play, in ms. */
const STORY_CHECK_MS = 500;
/** How close, in tiles, the player must come for a road trainer to challenge them. */
const TRAINER_SIGHT_TILES = 2;
/** How near, in tiles, the player comes to the researcher's spot before they make them (just before they'd be on screen). */
const RESEARCHER_SEEN_TILES = 12;
/** How near, in tiles, a Legendary is when the researcher points it out. */
const LEGEND_SEEN_TILES = 5;
/** How near, in tiles, the goal stays on its gang once it's been pointed out. */
const LEGEND_GOAL_TILES = 12;
/** How far, in tiles, the player must walk off before a trainer they turned down challenges them again. */
const TRAINER_FORGET_TILES = 5;
/** How long each thing said on the way to the van stays up (Chapter 8). */
const OVERHEARD_MS = 2600;
/** How long the Blue Lagoon's wild creatures leave the player alone after the van ride. */
const QUIET_AT_LAGOON_MS = 30_000;
/** The island (Chapter 8): how fast its guards stroll (against an ordinary walk), and how long they miss the player after landing or a fight. */
const GUARD_PACE = 0.75;
const UNSEEN_MS = 4000;
/** How far from Tuppence's drop-off, in tiles, the police are still on the move (Chapter 9): past the whole of the hunt. */
const MANHUNT_TILES = 90;
/** How near the player has to creep to whoever bought Lot Ten. */
const STRIKE_TILES = 2;
/** How far a creature walking off with the men in suits moves at a time. */
const WALKS_OFF_STEP = 1.2;
/** How far the view moves up as the great hall turns to stare, to get everybody in. */
const HALL_LOOK_UP_TILES = 1;
const PEN_GUARD = hostOf('kitchen')!;
/** How far the view moves up while the Council talks. */
const COUNCIL_LOOK_UP_TILES = 3.5;
/** How often a guest near the player says something. */
const GUEST_TALKS_MS = 4200;
/** How long after the last speech bubble the lines at the top come back: longer than the gap between two lines, so they don't flicker. */
const TOP_LINES_RETURN_MS = 1500;
/** What the guards see is lit on the ground: above it, below people. */
const SIGHT_CONE_DEPTH = 0.7;
/** How far the camera draws back to show the whole island. */
const ISLAND_ZOOM = 0.32;
/** How far the view pulls back as the ranch comes down. */
const RANCH_ZOOM = 0.55;
/** The party's confetti falls in front of everyone, and behind their speech. */
const CONFETTI_DEPTH = 90_000;

const CANCEL = 'cancel';

/** The arrows to the main story's goal, and to a subplot nearby. */
const OBJECTIVE_ARROW_COLOR = 0xf2e35c;
const SUBPLOT_ARROW_COLOR = 0x5fc8ff;
/** ...and to whoever has one of the player's guards. */
const THIEF_ARROW_COLOR = 0xff6b5e;
/** Where things are left outside a door, clear of the way in and of any guard (refreshGuards). */
const TRACE_SPOTS = [[-3, 1], [3, 1], [-4, 1], [4, 1], [-3, 2], [3, 2], [-3, -1], [3, -1]] as const;
/** How near their own door the player has to be to take on a gang that has come to collect. */
const DEFEND_WITHIN_TILES = 6;
/** The beaten gang has its last word before the day is planned again. */
const DEFENDED_MS = 2600;
/** An assassin comes on from no further off than this, by the way they'd walk. */
const HITMAN_WALK_TILES = 30;
/** From their creature landing on the player's to the fight, and from a killing in the street to the news of it. */
const HIT_LANDS_MS = 1100;
const HIT_NEWS_MS = 2600;
/** Chapter 3's gang: how near the player gets before the scene outside the hideout starts, and from how far off they can be seen standing there. */
const HIDEOUT_AT_TILES = 4;
const HIDEOUT_SEEN_TILES = 26;
/** Gossip in the street: when it first comes, how long between bits of it, and how soon to look again if nobody was about. */
const GOSSIP_FIRST_MS = 15_000;
const GOSSIP_EVERY_MS = 30_000;
const GOSSIP_RETRY_MS = 2_500;
const GOSSIP_LINE_MS = 5_500;
/** How near each other two gossips stand, in tiles. */
const GOSSIP_REACH = 4;
/** How near the player has to be to look closer at something in the street, in tiles. */
const LOOK_WITHIN_TILES = 1.4;
/** Between one fight and the next, when a subplot has them back to back. */
const NEXT_FIGHT_MS = 1800;

/** While playing, the game also saves this often, so walking around isn't lost. */
const AUTOSAVE_INTERVAL_MS = 5000;
/** An automatic copy is kept this often, so there's an earlier point to go back to. */
const AUTO_COPY_INTERVAL_MS = 5 * 60 * 1000;

/** How often to check who should be drawn near the player. */
const NEARBY_CHECK_MS = 500;
/** Look for more people to draw once the player has moved this many tiles. */
const NEARBY_MOVE_TILES = 6;

/**
 * What the dialogue box is currently showing: talking to an NPC, the menu
 * for choosing which creature uses its power, the game menu, or the
 * "start a new game?" confirmation.
 */
interface ConversationState {
  kind: 'talk' | 'power' | 'menu' | 'confirm-new-game' | 'sell' | 'run' | 'prop' | 'media' | 'council' | 'orders' | 'items' | 'shop' | 'pit-shop' | 'teach' | 'story-choice';
  /** The NPC being talked to; null for menus. */
  npc: NpcSprite | null;
  speaker: string;
  subtitle: string;
  dialogue: Conversation;
  /** Heal the party when the conversation ends. */
  heals: boolean;
  /** Whether ending it counts as having talked to the NPC (it doesn't for menus, threats and the like). */
  talked?: boolean;
  /**
   * Something to do once the last line has been read: ask the player to name a new gang, start a road trainer's
   * battle, or see a beaten trainer off.
   */
  then?: 'name-gang' | 'trainer-battle' | 'trainer-leaves' | 'gang-fight' | 'wolf-leaves' | 'squeeze-healing' | 'squeeze-fight' | 'tournament-healing' | 'tournament-round' | 'tournament-leaves' | 'group-leaves' | 'group-choice' | 'granny-goes' | 'ranch-door' | 'pen-opens' | 'lot-sold';
  /** The road trainer the conversation is with. */
  trainerId?: string;
}

/** How far beyond a power's blast, in tiles, a business owner sees it and comes running to pay. */
const PANIC_REACH = 6;

/** Letters the player may type into a gang's name. */
const NAME_KEY = /^[A-Za-z0-9' -]$/;

/** Whether a staged scene is one of the player's downfall (playerDownfall.ts) rather than the opening at Marta's. */
function isDownfall(scene: StagedScene): scene is DownfallScene {
  return 'marketId' in scene;
}

/** The explorable world: tile map, player, NPCs, collision, and camera. */
export class WorldScene extends Phaser.Scene {
  private player!: Player;
  private npcs: NpcSprite[] = [];
  /** Moves the townsfolk through their day. */
  private dailyLife!: DailyLife;
  /** Stages the gangs' visits to shops on the street. */
  private gangVisits!: GangVisits;
  /** The badges earned, and what's being counted towards them (badges/badges.ts). */
  private badges: BadgeState = NO_BADGES;
  /** What the player has looked closer at already: looking again doesn't count. */
  private readonly lookedAt = new Set<string>();
  /** Which page of the news N has open. */
  private newsPage: 'paper' | 'list' = 'paper';
  /** What's lying about in the nearest town (npc/traces.ts), and how it's drawn. */
  private traces: { trace: Trace; tile: { x: number; y: number }; art: Phaser.GameObjects.GameObject }[] = [];
  private tracesKey = '';
  /** Gossip the player has heard (npc/gossip.ts), and when they may next overhear some. */
  private readonly heard = new Set<string>();
  private nextGossipAt = GOSSIP_FIRST_MS;
  private comingVisits: readonly VisitScript[] = [];
  /** The guards standing at businesses' doors, by business. */
  private readonly guardImages = new Map<string, Phaser.GameObjects.Image>();
  /** When someone was last speaking on screen (see clearScreenForSpeech). */
  private lastSpeechAt = -Infinity;
  /** The story's scenes on the street (story/martaOpening.ts). */
  private storyStaging!: StoryStaging;
  /** The small stories that turn up as the player walks about (story/subplots.ts). */
  private subplots!: SubplotStage;
  /** When the story last looked for a scene to play (scene time), so it looks a couple of times a second, not every frame. */
  private storyCheckedAt = 0;
  /** The road trainers still waiting by the road (story/roadTrainers.ts). Story characters: not people in the world. */
  private trainers: { trainer: RoadTrainer; sprite: NpcSprite }[] = [];
  /** The trainer roads whose trainers have been put out this session (each road once). */
  private trainerRoadsPlaced = new Set<string>();
  /** The rival while on screen in Chapter 2 (story/rockBottom.ts): a story character, never a person in the world. */
  private rivalSprite: NpcSprite | null = null;
  /** True while the rival walks off after their scene, to vanish once there. */
  private rivalLeaving = false;
  /** Whether every creature in the party was knocked out when last looked (so the vet hint shows once each time). */
  private partyWasDown = false;
  /** Story-only characters on screen (Chapter 3's gang, Chapter 4's old catcher): never people in the world. */
  private storyCastSprites: NpcSprite[] = [];
  /** True while the story-only characters walk off after their scene (the gang running, the catcher leaving), to vanish once gone. */
  private storyCastLeaving = false;
  /** Chapter 3's councillor, leading the player to the hideout, what they're doing, and when they last looked for the way. */
  private guide: NpcSprite | null = null;
  private guideStep: LeadStep = 'lead';
  private guideLookedAt = -Infinity;
  /** Chapter 6's researcher at their hollow (story/firstLegendary.ts), and the Legendaries asleep in theirs, by species (story/partnership.ts). */
  private researcher: NpcSprite | null = null;
  private readonly legends = new Map<string, { image: Phaser.GameObjects.Image; zone: Phaser.GameObjects.Zone; collider: Phaser.Physics.Arcade.Collider }>();
  /** The researcher walking with the player in Chapter 7, and the tiles the player has crossed that they've still to. */
  private companion: NpcSprite | null = null;
  private companionTrail: { x: number; y: number }[] = [];
  private companionChats = 0;
  /** The player has backed out of the Colosseum fight, and is still at its door. */
  private colosseumBackedDown = false;
  /** The player has lost to the Weir Wolves (with creatures hurt or not), and hasn't left the hideout since. */
  private lostToWolves: 'hurt' | 'unhurt' | null = null;
  /** The player has lost to the Squeeze, and is still at the juice bar's door. */
  private lostToSqueeze = false;
  /** The player has lost a round of the tournament, and is still at the Colosseum's door. */
  private lostRound = false;
  /** Chapter 8: Tuppence and the men in suits on their way to the van, what they've been overheard saying, and when they last spoke. */
  private ledAway: NpcSprite[] = [];
  private overheard = 0;
  private overheardAt = 0;
  private vanRoad: { x: number; y: number }[] | null = null;
  private van: Phaser.GameObjects.Graphics | null = null;
  /** The player is hidden in the back of the van. */
  private riding = false;
  private submarine: Phaser.GameObjects.Graphics | null = null;
  private passengers: NpcSprite[] = [];
  /** The guards or police on patrol (with the ground each one sees), the island's prisoners by group, those running for the jetty, and its guests. */
  private patrols: { trainer: RoadTrainer; sprite: NpcSprite; round: readonly { x: number; y: number }[]; corner: number }[] = [];
  private sightCones: Phaser.GameObjects.Graphics | null = null;
  private prisoners = new Map<string, NpcSprite[]>();
  private escaping: NpcSprite[] = [];
  private guests: NpcSprite[] = [];
  private guestSpokeAt = 0;
  private islandSubmarine: Phaser.GameObjects.Graphics | null = null;
  /** The guards don't notice the player until this moment (just landed, or just fought one). */
  private unseenUntil = 0;
  /** The researcher has said their piece about the island (once a session). */
  private saidAshore = false;
  /** A notice to show once the conversation going on is over. */
  private noticeAfterTalk: string | null = null;
  /** The researcher has spoken up, and won't again until the player has walked away and come back. */
  private researcherJustSpoke = false;
  /** The Blue Lagoon's guardian while it blocks the way to Copperton (story/lagoonGuardian.ts): its picture and the wall it makes. */
  private guardian: { image: Phaser.GameObjects.Image; zone: Phaser.GameObjects.Zone; collider: Phaser.Physics.Arcade.Collider } | null = null;
  /** The roadblocks that keep the player out of towns (story/roadblocks.ts), worked out from the map (again after a blast changes it). */
  private closedRoadblocks: Roadblock[] = [];
  /** The roadblocks drawn now, by id: their picture and the one-way wall they make. */
  private readonly roadblocks = new Map<string, { block: Roadblock; picture: Phaser.GameObjects.Graphics; zone: Phaser.GameObjects.Zone; collider: Phaser.Physics.Arcade.Collider }>();
  /** True while the rival's naming menu is open (the world pauses only from the next frame, so the story mustn't start the scene again meanwhile). */
  private rivalMenuOpen = false;
  /** The business Voss is offering for while the player decides (Chapter 1's end). */
  /** What an officer has seen the player do, until it's been dealt with (simulation/playerPolice.ts). */
  private caught: Caught | null = null;
  /** Tuppence has a lift to offer: at the start of a session, and after each town's campaign (story/campaign.ts). */
  private rideDue = true;
  /** Whoever's on their way to do somebody in, near the player (simulation/assassins.ts). */
  private hitman!: HitmanStage;
  private grays!: GraysStage;
  /** When the Greys may turn up: not until the player has read how the election went. */
  private graysAt = 0;
  /** The secret ranch, and the museum it hides behind. */
  private ranch!: RanchStage;
  private auction!: AuctionStage;
  /** Where the buyer has just walked: Lot Ten is led along behind them. */
  private buyerTrail: { x: number; y: number }[] = [];
  private saidPavilion = false;
  /** Whether the player is drawn in the ranch's cloak and mask. */
  private dressedUp = false;
  private saidAtRanch = false;
  /** Dead people's friends who come for the player, and the one who's asking now. */
  private avenging!: AvengerStage;
  private asking: Avenger | null = null;
  /** The job the player has just called somebody out on. */
  private confronted: Contract | null = null;
  /** The people who came for the player, their leader first (npc/uprisingLines.ts). */
  private mob: string[] = [];
  private storyChoiceMarket: string | null = null;
  /** The trainer who last challenged the player as they walked past: they don't ask again until the player has walked off. */
  /** Duchess Vane and the hostages at the back of Town Hall, and her Terragator (story/townHallChoice.ts). They stand where they're put. */
  private hallCast: NpcSprite[] = [];
  /** The Council's hybrids, looming in the chamber: the beaten ones sit there without a glow. */
  private pets: Phaser.GameObjects.GameObject[] = [];
  private precious: Phaser.GameObjects.Image | null = null;
  /** What keeps the player from walking through the Duchess and her Terragator. */
  private hallCastBarriers: { destroy: () => void }[] = [];
  /** Hand-written characters out of sight in the street because they're hostages. */
  private hiddenHostages = new Set<NpcSprite>();
  /** The player asked for time to think, or lost to the Duchess: she waits until they've walked away and come back. */
  private thinkingItOver = false;
  /** The barrier behind each gang member holding a gap in Town Hall, by their id. */
  private hallBarriers = new Map<string, { zone: Phaser.GameObjects.Zone; collider: Phaser.Physics.Arcade.Collider }>();
  private trainerJustMet: string | null = null;
  /** How each townsperson is currently dressed, to notice when it should change. */
  private readonly looks = new Map<string, string>();
  /**
   * What everyone remembers about the player, by id, including townsfolk
   * who aren't drawn right now (see npc/nearby.ts); a drawn NPC's own
   * state is the up-to-date one.
   */
  private readonly npcStates = new Map<string, NpcState>();
  /** When to next check who should be drawn, and where the player was when people were last looked for. */
  private nextNearbyCheck = 0;
  private lastShownFrom: { x: number; y: number } | null = null;
  /** Everyone in the world as of the last day's end, to tell newcomers apart. */
  private previousPeople: WorldState['people'] = {};
  private ui!: UIScene;
  private directionInput = new DirectionInput();
  private conversation: ConversationState | null = null;
  /** A business owner running over to pay up after the player's creature used its power nearby. */
  private panicking: NpcSprite | null = null;
  /** The player is typing a name for the gang they're starting with this NPC. */
  private naming: { npc: NpcSprite; text: string; suggestion: string } | null = null;
  /** The map's tiles; the source of truth for what has been destroyed. */
  private grid: TileId[][] = [];
  /** Scorched ground still growing back (world/groundHealing.ts). */
  private scars: Scar[] = [];
  private ground!: Phaser.Tilemaps.TilemapLayer | Phaser.Tilemaps.TilemapGPULayer;
  /**
   * The player's party, as the party helpers in playerState.ts see it. Since
   * 2026-12-03 creatures live in the world (the player's own creatures on
   * their person, like anyone's), so this reads and writes them there.
   */
  private get playerState(): PlayerState {
    return { ...createPlayerState(), party: this.world?.people[PLAYER_ID]?.creatures ?? [] };
  }

  private set playerState(state: PlayerState) {
    this.world = withCreatures(this.world, PLAYER_ID, state.party);
  }
  /** The world simulation; advances while the game is open. */
  private world!: WorldState;
  /** The main storyline's record, kept beside the world, never in it (src/story/). */
  private story: StoryState = newStory();
  /** The story's current goal on screen, and the arrows pointing to it (story/rockBottom.ts). */
  private objective: Objective | null = null;
  private objectiveArrows!: Phaser.GameObjects.Graphics;
  /** The player's character: name, gender and look (from the character screen, or the old look for older games). */
  private character: MadeCharacter = DEFAULT_PLAYER;
  private inBattle = false;
  /** Waiting for a number after L in the creatures panel: which creature leads. */
  private leadPick = false;
  /** Which page of the creatures panel is showing (see creaturePanel.ts). */
  private creatureView: CreaturePanelView = 'main';
  /** The signs on the buildings, by building id (see refreshBuildingLabels). */
  /** The Police Chief and her desk, while the race for President is on. */
  private electionDesk: Phaser.GameObjects.GameObject[] | null = null;
  private buildingLabels = new Map<string, Phaser.GameObjects.Text>();
  /** The roofs and fronts drawn on business buildings, by building id, with what they show (see refreshBuildingArt). */
  private buildingArt = new Map<string, { key: string; graphics: Phaser.GameObjects.Graphics | Phaser.GameObjects.Image }>();
  /**
   * Buildings the player has just watched a gang wreck on the street. The
   * visit is a preview of the day (the simulation wrecks the business when
   * the day ends), so these look wrecked from the moment it happens until then.
   */
  private wreckedToday = new Set<string>();
  /** The player's stake on a pit bout, changed with + and - on the fights page. */
  private pitStake: number = BET_RULES.minStake;
  /** Which page of boarded creatures the kennel's fetch view shows. */
  private fetchPage = 0;
  private encounterCooldownUntil = 0;
  /** The wild creatures out in the world now (the ones beaten are removed). */
  private wildRoamers: WildCreatureSprite[] = [];
  /** The ships coming into the ports (cosmetic, on real time: see ShipTraffic). */
  private ships?: ShipTraffic;
  /** The town or reserve the player was last in (null on the road); undefined before the first frame. */
  private lastPlace: string | null | undefined = undefined;
  /** The colour family the world map is showing alone (null: all of them). */
  private mapFamily: MapFamily | null = null;
  /** Whether the world map is showing the gangs (G) instead of the businesses. */
  private mapGangs = false;
  /** Where the game is saved; null if the browser blocks storage. */
  private store: GameStore | null = null;
  /** Set while starting over or importing, so the old game isn't saved again on the way out. */
  private savingDisabled = false;
  private warnedSaveFailed = false;
  /** Set while a saved game is being kept, loaded or deleted, so a second choice can't cut across it. */
  private storageBusy = false;

  constructor() {
    super('WorldScene');
  }

  create(data?: { character?: MadeCharacter; economy?: EconomyId }): void {
    this.store = gameStore();
    if (this.store) this.store.onWriteFailed = () => this.warnSaveFailed();
    const loaded = this.store ? loadGame(this.store) : null;
    const save = loaded?.status === 'loaded' ? loaded.save : null;
    // An unreadable save is kept in storage, so nothing is saved over it until the player starts a new game (2026-12-09).
    if (loaded?.status === 'broken') this.savingDisabled = true;

    const freshGrid = parseAsciiMap(WORLD_MAP);
    const savedTiles = save && savedGrid(save, WORLD_MAP_ID, freshGrid);
    // Town Hall's inside and the Legendaries' hollows are laid over the map here, so an older save gets it without losing anything.
    this.grid = withRanch(withIsland(withCouncilRoom(withSubmarine(withHollows(withTownHall(savedTiles ?? freshGrid)))), !!save?.story && isIslandGone(save.story)), !!save?.story && ranchState(save.story) === 'flat');
    // Scorched ground grows back: the scars saved with the game, and any scorched ground an older game never remembered.
    if (savedTiles) {
      const kept: Scar[] = (save?.ground ?? []).map(([x, y, from, day]) => ({ x, y, from: from as TileId, day }));
      this.scars = [...kept, ...unrememberedScars(savedTiles, freshGrid, kept, save?.world.day ?? 1)].filter((scar) => !isIslandPatch(scar) && !isInRanch(scar));
    }
    // The player lives in the world as one more person (added to saves from before they did).
    this.world = withPlayer(save?.world ?? createWorldState(newSeed(), { vampires: true, economy: data?.economy }));
    useEconomy(this.world.economy);
    this.story = save?.story ?? newStory();
    this.badges = withPastHits(save?.badges ?? NO_BADGES, this.world);
    // The player's life savings, once: a new game, or an older one from before Chapter 1 gave them.
    ({ world: this.world, story: this.story } = giveLifeSavings(this.world, this.story));
    // A new game brings the character just made; a saved one has its own (none for games from before the character screen).
    this.character = save?.character ?? data?.character ?? DEFAULT_PLAYER;
    // The rival living in a world from before hair showed gender takes theirs from the story.
    const rival = rivalOf(this.story);
    const rivalHere = this.world.people[RIVAL_ID];
    if (rival && rivalHere) this.world = { ...this.world, people: { ...this.world.people, [RIVAL_ID]: { ...rivalHere, look: rival.look } } };
    redrawCharacterTextures(this, PLAYER_ID, this.character.look);
    // A save from before creatures lived in the world kept the party apart: it moves onto the player.
    if (save?.playerState && !this.world.people[PLAYER_ID].creatures) this.playerState = save.playerState;
    // A fresh copy of the map doesn't have the buildings put up since, or the sites; the saved one already does.
    if (!savedTiles) {
      for (const id of Object.keys(this.world.built ?? {})) this.drawOnGrid(this.constructionTiles(id, 'done'));
    }
    // Sites are always drawn afresh, so ones in older saves get the gate in their fence (2026-12-12: the player who
    // ordered a build was shut inside it).
    for (const id of Object.keys(this.world.sites ?? {})) this.drawOnGrid(this.constructionTiles(id, 'site', this.world.sites![id]));
    this.previousPeople = this.world.people;

    const map = this.make.tilemap({
      data: this.grid.map((row) => [...row]),
      tileWidth: TILE_SIZE,
      tileHeight: TILE_SIZE,
    });
    const tileset = map.addTilesetImage(TILESET_KEY);
    if (!tileset) throw new Error('Failed to create tileset');
    const ground = map.createLayer(0, tileset, 0, 0);
    if (!ground) throw new Error('Failed to create map layer');
    ground.setCollision([...SOLID_TILES]);
    this.ground = ground;

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);

    // A position saved on a different map means nothing here, so only trust it with the saved tiles.
    const start = this.startPosition(savedTiles ? save : null);
    this.player = new Player(this, start.x, start.y);
    this.ships = new ShipTraffic(this, WORLD_DOCKS);
    if (save) this.player.face(save.player.facing);
    this.physics.add.collider(this.player, ground);

    // The hand-written NPCs are always here. Everyone else the simulation
    // tracks appears as townsfolk when they're near the player (refreshNearby).
    const authored = new Set(NPCS.map((def) => def.id));
    for (const [id, state] of Object.entries(save?.npcs ?? {})) this.npcStates.set(id, state);
    // (A hand-written character who has died in the world is gone for good.)
    this.npcs = NPCS.filter((def) => this.world.people[def.id]).map((def) => new NpcSprite(this, def));
    // Hand-written NPCs stay where the story puts them; everyone else goes about their day.
    this.dailyLife = new DailyLife(
      () => this.world,
      () => this.grid,
    );
    for (const npc of this.npcs) if (!authored.has(npc.definition.id)) this.dailyLife.add(npc, this.time.now);
    this.dressTownsfolk();
    this.setUpHitman();
    this.setUpAvengers();
    this.gangVisits = new GangVisits(this, {
      sprites: () => this.npcs,
      grid: () => this.grid,
      staysPut: (npc) => authored.has(npc.definition.id),
      isTalking: (npc) => this.hitman.isInvolved(npc) || this.avenging?.isInvolved(npc) || this.conversation?.npc === npc || this.mob.includes(npc.definition.id) || this.storyStaging?.isBusy(npc) || this.subplots?.isInvolved(npc),
      isBlocked: (tile) => tile.x === Math.floor(this.player.x / TILE_SIZE) && tile.y === Math.floor(this.player.y / TILE_SIZE),
      bring: (ids, door) => this.bringToVisit(ids, door),
      onStart: (script) => {
        if (!isNear(this.player, buildingById(script.buildingId).door)) return;
        if (this.officerSeesVisit(script)) return;
        const gang = script.gangName[0].toUpperCase() + script.gangName.slice(1);
        this.ui.showNotice(isPlayer(script.ownerId) ? `${gang} have turned up at your ${businessWord(script.marketId)}!` : `${gang} have turned up at ${this.shortNameOf(script.ownerId)}'s shop.`);
      },
      onEffect: (effect, door) => {
        if (effect === 'wrecked') {
          const building = WORLD_BUILDINGS.find((b) => b.door.x === door.x && b.door.y === door.y);
          if (building) this.wreckedToday.add(building.id);
          this.refreshBuildingLabels();
        }
        if (!isNear(this.player, door)) return;
        if (effect === 'wrecked') this.cameras.main.shake(500, 0.008);
        else this.cameras.main.flash(150, 120, 30, 30);
      },
    });
    this.planTodaysVisits();
    // Businesses repaired since this game was saved (or before walls followed repairs) stand whole again.
    this.rebuildRepairedWalls();
    this.placeTrainers();
    this.placeHallGuards();
    this.placeHallCast();
    this.placeChapter8();
    this.placeGuardian();
    this.findClosedRoads();
    this.syncRoadblocks();
    this.objectiveArrows = this.add.graphics().setDepth(OBJECTIVE_ARROW_DEPTH);
    this.storyStaging = new StoryStaging(this, {
      sprites: () => [...this.hallCast, ...this.deskChief(), ...this.npcs, ...(this.rivalSprite ? [this.rivalSprite] : []), ...this.storyCastSprites],
      player: () => this.player,
      grid: () => this.grid,
      staysPut: (npc) => authored.has(npc.definition.id) || this.hallCast.includes(npc) || this.deskChief().includes(npc),
      isBlocked: (tile) => tile.x === Math.floor(this.player.x / TILE_SIZE) && tile.y === Math.floor(this.player.y / TILE_SIZE),
      bring: (ids, door) => this.bringForStory(ids, door),
      companion: () => (this.companion?.visible ? this.companion.tile : null),
      onEffect: (scene, effect) => {
        if (effect === 'roar') return this.preciousRoars();
        if (effect === 'gather') return this.grays.gather(this.storyCastSprites.map((s) => s.tile));
        if (effect === 'unmask') {
          this.cameras.main.flash(500, 255, 255, 230);
          this.grays.unmask();
          return this.unmaskSwingle();
        }
        if (effect === 'greys-gone') {
          this.cameras.main.flash(350, 160, 20, 30);
          for (const s of this.storyCastSprites.filter((c) => GREY_IDS.includes(c.definition.id))) this.tweens.add({ targets: s, alpha: 0, duration: 700 });
          return;
        }
        if (effect === 'demolish') return this.demolishTownHall();
        // Chapter 2's end: the owners take everything the player has on them and owns.
        if (effect === 'take-everything') {
          const done = applyBetrayal(this.world, this.story, scene);
          ({ world: this.world, story: this.story } = done);
          this.cameras.main.flash(200, 120, 30, 30);
          const lost = done.taken ? Object.keys(done.taken.businesses).length + Object.keys(done.taken.buildings).length + Object.keys(done.taken.shares).length : 0;
          this.ui.showNotice(
            `They took ${coinsText(done.taken?.coins ?? 0)} from your pockets${lost > 0 ? ` and everything you owned (${lost} ${lost === 1 ? 'business or building' : 'businesses, shares and buildings'})` : ''}. Your bank account and your creatures are safe.`,
            9000,
          );
          this.refreshStatus();
          this.refreshBuildingLabels();
          this.planTodaysVisits();
          // Chapter 3 has begun: its trainers take their places on the road east to Millwick, and Crestview's east gate opens.
          this.placeTrainers();
          this.syncRoadblocks();
          this.saveNow();
          return;
        }
        if (isStrikeScene(scene)) ({ world: this.world, story: this.story } = applyStrike(this.world, this.story, scene));
        else ({ world: this.world, story: this.story } = isDownfall(scene)
          ? applyDownfallEffect(this.world, this.story, scene, effect)
          : applyEffect(this.world, this.story, scene, effect));
        if (effect === 'wreck') this.cameras.main.shake(500, 0.008);
        // Marta has lost everything: the player's turn to try Tin Street.
        if (effect === 'sell' && !isDownfall(scene)) {
          this.ui.showNotice(`You have ${lifeSavings()} coins of life savings. Open a business in one of Tin Street's empty shops, and show them how it's done.`, 9000);
        }
        if (effect === 'rob') this.ui.showNotice('The Crew emptied your pockets.', 5000);
        this.refreshStatus();
        this.refreshBuildingLabels();
        // The world changed mid-day: what the gangs will do for the rest of today is worked out again.
        this.planTodaysVisits();
        this.saveNow();
      },
      onDone: (scene) => {
        // If another scene follows on from this one, it starts at once, leaving no moment to act in between.
        this.storyCheckedAt = -Infinity;
        // Chapter 2: "Do you remember me?" is asked; the player makes the rival before the scene goes on.
        if (scene.beatId === RIVAL_ASKS_SCENE) {
          this.saveNow();
          this.openRivalMenu();
          return;
        }
        if (scene.beatId === UPRISING_SCENE) {
          this.askToSign();
          return;
        }
        if (isTownHallScene(scene)) {
          this.story = playedTownHallScene(this.story, scene);
          this.afterTownHallScene(scene);
          this.saveNow();
          return;
        }
        if (isColosseumScene(scene)) {
          this.story = playedColosseumScene(this.story, scene);
          this.afterColosseumScene(scene);
          this.saveNow();
          return;
        }
        if (isChapter9Scene(scene)) {
          this.story = playedChapter9Scene(this.story, scene);
          if (scene.beatId === CHAPTER_9_BEATS.wanted) this.getAway();
          else this.afterCouncil();
          this.storyCheckedAt = -Infinity;
          this.saveNow();
          return;
        }
        if (isCampaignScene(scene)) {
          this.afterCampaignScene(scene);
          return;
        }
        if (isChapter10Scene(scene)) {
          this.endStory();
          return;
        }
        if (isGraysScene(scene)) {
          this.afterGrays(scene);
          return;
        }
        if (isHybridScene(scene)) {
          this.story = playedHybridScene(this.story, scene);
          this.lookUp(0);
          this.storyCheckedAt = -Infinity;
          if (startsHybridBattle(scene)) this.startHybridBattle();
          else this.afterHybrids();
          this.saveNow();
          return;
        }
        if (isIslandScene(scene)) {
          this.story = playedIslandScene(this.story, scene);
          if (endsChapter8(scene)) this.afterChapter8(scene);
          this.storyCheckedAt = -Infinity;
          this.saveNow();
          return;
        }
        if (isPartyScene(scene)) {
          this.story = partied(this.story);
          this.afterParty(scene);
          this.saveNow();
          return;
        }
        if (isTournamentScene(scene)) {
          this.story = playedTournamentScene(this.story, scene);
          this.afterTournamentScene(scene);
          this.saveNow();
          return;
        }
        if (isJuiceScene(scene)) {
          this.story = playedJuiceScene(this.story, scene);
          this.afterJuiceScene(scene);
          this.saveNow();
          return;
        }
        if (isRanchScene(scene)) {
          this.story = playedRanchScene(this.story, scene);
          if (startsSuitsFight(scene)) this.startSuitsFight();
          else this.payToLeave();
          this.saveNow();
          return;
        }
        if (isStrikeScene(scene)) {
          this.sendStoryCastOff(buildingById(scene.buildingId).door);
          this.ui.showNotice(`${TOWN_HALL_GANG.name} have wrecked businesses in town, and their owners are desperate. As a councillor you can buy them for next to nothing: press G, then Distressed businesses.`, 12000);
          this.saveNow();
          return;
        }
        if (isChapter4Scene(scene)) {
          this.story = playedChapter4Scene(this.story, scene);
          this.sendStoryCastOff(buildingById(scene.buildingId).door);
          this.saveNow();
          return;
        }
        if (isChapter3Scene(scene)) {
          this.story = playedChapter3Scene(this.story, scene);
          this.afterChapter3Scene(scene);
          this.saveNow();
          return;
        }
        if (scene.beatId === ROCK_BOTTOM_BEATS.rival) {
          this.story = metRival(this.story, this.world.day);
          this.sendRivalOff(buildingById(scene.buildingId).door);
        } else if (scene.beatId === ROCK_BOTTOM_BEATS.betrayal) {
          this.sendRivalOff(buildingById(scene.buildingId).door);
        } else if (isRockBottomScene(scene)) this.story = playedBeat(this.story, scene.beatId);
        this.saveNow();
        if (isDownfall(scene) && scene.choice) this.askStoryChoice(scene);
      },
    });
    for (const npc of this.npcs) {
      const remembered = save?.npcs[npc.definition.id];
      if (remembered) npc.npcState = remembered;
    }
    // The player walks through townsfolk: solid people could box the player in a doorway, with no way out.
    this.refreshNearby(true);

    for (const spawn of WILD_SPAWNS) for (const tile of spawn.tiles) this.putWild(spawn, tile);

    const camera = this.cameras.main;
    camera.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    camera.setZoom(ZOOM);
    camera.startFollow(this.player, true);

    this.setUpSubplots();
    this.setUpInput();
    this.setUpAutosave();
    this.scene.launch('UIScene');
    this.ui = this.scene.get('UIScene') as UIScene;
    // The UI scene finishes setting up after this one; update it once it's ready.
    this.ui.events.once(Phaser.Scenes.Events.CREATE, () => {
      this.refreshStatus();
      if (!this.store) this.ui.showNotice("This browser is blocking storage, so the game can't be saved.", 6000);
      else if (loaded?.status === 'broken') {
        this.ui.showNotice("Your save couldn't be loaded, so a new game was started. Your save is kept, and this game won't save over it.", 8000);
        console.warn('Save could not be loaded:', loaded.error);
      } else if (loaded?.status === 'loaded' && loaded.salvaged) {
        this.ui.showNotice(`Welcome back! Some parts of your save couldn't be read and were left out (${loaded.salvaged.join(', ')}). They're kept, not lost.`, 10000);
      } else if (save) this.ui.showNotice('Welcome back! Your game was loaded.');
    });
  }

  /**
   * Where the player appears: their saved position if it's still on a
   * walkable tile inside the map, otherwise the map's spawn point.
   */
  private startPosition(save: SaveData | null): { x: number; y: number } {
    const spawn = { x: (PLAYER_SPAWN.x + 0.5) * TILE_SIZE, y: (PLAYER_SPAWN.y + 0.5) * TILE_SIZE };
    if (!save) return spawn;
    const { x, y } = save.player;
    const tile = this.grid[Math.floor(y / TILE_SIZE)]?.[Math.floor(x / TILE_SIZE)];
    return tile !== undefined && !SOLID_TILES.includes(tile) ? { x, y } : spawn;
  }

  /** A snapshot of everything that should survive closing the game. */
  private buildSave(): SaveData {
    return {
      version: SAVE_VERSION,
      savedAt: new Date().toISOString(),
      mapId: WORLD_MAP_ID,
      map: toAsciiMap(this.grid),
      ground: this.scars.map((s) => [s.x, s.y, s.from, s.day]),
      player: { x: this.player.x, y: this.player.y, facing: this.player.facing },
      npcs: {
        ...Object.fromEntries([...this.npcStates].filter(([id]) => this.world.people[id] || NPCS.some((def) => def.id === id))),
        ...Object.fromEntries(this.npcs.map((npc) => [npc.definition.id, npc.npcState])),
      },
      world: this.world,
      story: this.story,
      badges: this.badges,
      character: this.character,
    };
  }

  /** Saves the game now. Called after anything important, and every few seconds. */
  private saveNow(): void {
    if (!this.store || this.savingDisabled) return;
    if (!saveGame(this.store, this.buildSave())) this.warnSaveFailed();
  }

  /** Keeps an automatic copy, and says so at once if this game couldn't be loaded again: while it can still be put right. */
  private async keepAutoCopy(): Promise<void> {
    if (!this.store || this.savingDisabled || this.storageBusy) return;
    const { unreadable } = await this.store.autoCopy(this.buildSave());
    if (unreadable === undefined) return;
    console.error('This game could not be loaded again:', unreadable);
    this.ui.showNotice(`Warning: this game wouldn't load again if you closed it (${unreadable}). Keep it open, press Esc to export a backup file, and report this.`, 30000);
  }

  /** Says once that saving isn't working. */
  private warnSaveFailed(): void {
    if (this.warnedSaveFailed || this.savingDisabled) return;
    this.warnedSaveFailed = true;
    this.ui.showNotice("The game couldn't be saved. Your browser's storage may be full.", 6000);
  }

  /**
   * Puts something else in the current game's place (a saved game, a backup, or nothing for a new game) and reloads the
   * page to play it. Autosaving stops first, so the game being left can't be written back over it. False, with this game
   * carrying on and saving as before, if the browser wouldn't store it.
   */
  private async replaceGame(put: (store: GameStore) => boolean): Promise<boolean> {
    if (!this.store) return false;
    const wasDisabled = this.savingDisabled;
    this.savingDisabled = true;
    await this.store.flush();
    if (put(this.store) && (await this.store.flush())) {
      window.location.reload();
      return true;
    }
    this.savingDisabled = wasDisabled;
    this.saveNow();
    return false;
  }

  /** Runs a job on the saved games, unless one is already running. */
  private async withStorage(job: (store: GameStore) => Promise<void>): Promise<void> {
    if (!this.store || this.storageBusy) return;
    this.storageBusy = true;
    try {
      await job(this.store);
    } finally {
      this.storageBusy = false;
    }
  }

  private setUpAutosave(): void {
    this.time.addEvent({ delay: AUTOSAVE_INTERVAL_MS, loop: true, callback: () => this.saveNow() });
    this.time.addEvent({ delay: AUTO_COPY_INTERVAL_MS, loop: true, callback: () => void this.keepAutoCopy() });
    // Also save when the tab is hidden or closed.
    const onHide = () => {
      if (document.visibilityState === 'hidden') this.saveNow();
    };
    const onPageHide = () => this.saveNow();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
    });
  }

  /** While anyone speaks on screen (or a story scene plays), the lines at the top make way for them. */
  private clearScreenForSpeech(): void {
    if (this.storyStaging.isPlaying || SpeechBubble.isAnyInView(this)) this.lastSpeechAt = this.time.now;
    this.ui.hideTopLines(this.time.now - this.lastSpeechAt < TOP_LINES_RETURN_MS);
  }

  update(_time: number, delta: number): void {
    // The world clock runs whenever this scene does: not during battles, and
    // not while the browser tab is hidden (Phaser stops the loop then).
    this.passTime(Math.min(delta, MAX_FRAME_MS));
    const playerTile = { x: Math.floor(this.player.x / TILE_SIZE), y: Math.floor(this.player.y / TILE_SIZE) };
    // Wild creatures roam whether seen or not; the player only sees those within a few tiles.
    const here = { x: this.player.x / TILE_SIZE, y: this.player.y / TILE_SIZE };
    for (const wild of this.wildRoamers) {
      wild.roam(Math.min(delta, MAX_FRAME_MS));
      wild.fadeToward(canSeeWild({ x: wild.x / TILE_SIZE, y: wild.y / TILE_SIZE }, here), Math.min(delta, MAX_FRAME_MS));
    }
    this.gangVisits.update(this.time.now, Math.min(delta, MAX_FRAME_MS), this.world.msIntoDay / DAY_LENGTH_MS);
    this.storyStaging.update(this.time.now, Math.min(delta, MAX_FRAME_MS));
    // The main story comes first: a subplot makes way for its scenes.
    if (this.storyStaging.isPlaying) this.subplots.cancel();
    this.story = dropStaleTale(this.story, W_STORIES, this.world);
    this.subplots.update(this.time.now, Math.min(delta, MAX_FRAME_MS));
    this.hitman.update(this.time.now, Math.min(delta, MAX_FRAME_MS));
    this.ranch.update();
    this.auction.update();
    this.avenging.update(this.time.now, Math.min(delta, MAX_FRAME_MS));
    this.walkRivalOff(Math.min(delta, MAX_FRAME_MS));
    this.walkStoryCastOff(Math.min(delta, MAX_FRAME_MS));
    this.keepHideout(Math.min(delta, MAX_FRAME_MS));
    this.walkCompanion(Math.min(delta, MAX_FRAME_MS));
    this.walkLedAway(Math.min(delta, MAX_FRAME_MS));
    this.walkIsland(Math.min(delta, MAX_FRAME_MS));
    this.walkPatrols(Math.min(delta, MAX_FRAME_MS));
    this.companionHeals();
    this.walkResearcher(Math.min(delta, MAX_FRAME_MS));
    // (The mob stands its ground until it has had its say.)
    if (this.mob.length > 0 && !this.conversation && !this.storyStaging.isPlaying && !this.inBattle) this.mob = [];
    this.warnIfPartyDown();
    this.askWhichSeat();
    this.drawObjectiveArrows();
    this.playStory();
    this.clearScreenForSpeech();
    this.dailyLife.update(
      this.time.now,
      Math.min(delta, MAX_FRAME_MS),
      (npc) => this.hitman.isInvolved(npc) || this.avenging?.isInvolved(npc) || this.conversation?.npc === npc || this.mob.includes(npc.definition.id) || this.gangVisits.isBusy(npc) || this.storyStaging.isBusy(npc) || this.subplots.isInvolved(npc) || this.panicking === npc || npc === this.guide || (npc.definition.id === MARTA_ID && this.isOwedStarter),
      (tile) => tile.x === playerTile.x && tile.y === playerTile.y,
    );

    this.announcePlace();
    this.ships?.update(Math.min(delta, MAX_FRAME_MS), this.playerTile());

    // The player stands still while a story scene plays, so everyone in it stays on screen.
    if (this.conversation || this.naming || this.panicking || this.ui.isNewsOpen || this.ui.openPopup || this.storyStaging.isPlaying || this.riding) {
      if (this.storyStaging.isPlaying) this.ui.setPrompt(null);
      this.player.move(null);
      return;
    }
    this.player.move(this.directionInput.current);
    // Draw characters lower on screen in front of those above them.
    this.player.setDepth(this.player.y);
    this.enterOrLeaveCave();
    this.leaveTownHall();
    this.leaveSubmarine();
    this.leaveCouncil();
    this.leaveRanch();
    this.dressForTheRanch();
    this.watchTheHall();
    this.watchForTuppence();
    this.watchForTrainers();
    this.watchForResearcher();
    this.watchForLegends();
    if (this.conversation) return;
    this.passGossipOn();

    // An assassin on the screen can be called out from any distance, whatever else there is to do here.
    const prompt = (text: string | null) => this.ui.setPrompt([this.assassinToShoutAt ? 'H  Shout “Assassin!”' : null, text].filter((x) => x !== null).join('     ') || null);
    if (this.subplots.canStepIn) {
      prompt('Space  Step in');
      return;
    }
    if (this.gangAtMyDoor()) {
      prompt('Space  Defend your business');
      return;
    }
    if (this.hitman.inReach) {
      const species = this.hitman.speciesId;
      prompt(`Space  Confront the stranger${species ? ` with the ${getSpecies(species).name}` : ''}`);
      return;
    }
    const target = this.findInteractionTarget();
    const door = target ? null : this.buildingAtDoor();
    const trace = target || door ? null : this.traceHere();
    const plot = target || door ? null : this.plotHere();
    prompt(target ? `Space  Talk to ${target.definition.name}` : this.atTownHallDoor() ? 'Space  Go into Town Hall' : this.storyDoor() ? `Space  ${this.storyDoor()!.prompt}` : door ? this.doorPrompt(door) : trace ? 'Space  Look closer' : plot ? 'Space  Build on this empty plot' : null);

    if (this.time.now >= this.nextNearbyCheck) {
      this.nextNearbyCheck = this.time.now + NEARBY_CHECK_MS;
      this.refreshTraces();
      this.refreshNearby();
    }
  }

  /** Moves the player through a cave's mouth or exit (caves.ts): stepping on a link takes them to its other end. */
  private enterOrLeaveCave(): void {
    const here = this.playerTile();
    const link = [...CAVE_LINKS, ...LEVEL_LINKS, ...MINE_LINKS, ...HOLLOW_LINKS].find((l) => l.from.x === here.x && l.from.y === here.y);
    if (!link) return;
    const x = (link.to.x + 0.5) * TILE_SIZE;
    const y = (link.to.y + 0.5) * TILE_SIZE;
    this.player.setPosition(x, y);
    this.player.body?.reset(x, y);
    const inside = link.to.y > link.from.y;
    this.ui.showNotice(link.say ?? (inside ? 'You go down into the cave.' : 'You climb back up into the sunlight.'), 2500);
  }

  private playerTile(): { x: number; y: number } {
    return { x: Math.floor(this.player.x / TILE_SIZE), y: Math.floor(this.player.y / TILE_SIZE) };
  }

  /**
   * Draws the people near the player and stops drawing those far away (see
   * npc/nearby.ts). The simulation runs everyone either way. Looks for new
   * people once the player has moved a little, or when `force`d.
   */
  private refreshNearby(force = false): void {
    const here = this.playerTile();
    const authored = new Set(NPCS.map((def) => def.id));
    // The hostages are in Town Hall, not out in the street, until the player settles it.
    const held = new Set(duchessWaits(this.story) || guardsInTownHall(this.story).length > 0 ? hostages(this.world, this.story) : []);
    for (const npc of [...this.npcs]) {
      if (!held.has(npc.definition.id) || this.conversation?.npc === npc || this.storyStaging?.isBusy(npc) || this.gangVisits?.isBusy(npc)) continue;
      if (!authored.has(npc.definition.id)) this.stopDrawing(npc);
      else if (!npc.isIndoors) {
        npc.goIndoors();
        this.hiddenHostages.add(npc);
      }
    }
    for (const npc of this.hiddenHostages) {
      if (held.has(npc.definition.id)) continue;
      this.hiddenHostages.delete(npc);
      if (npc.active) npc.comeOutdoors();
    }
    for (const npc of [...this.npcs]) {
      if (authored.has(npc.definition.id) || this.hitman?.isInvolved(npc) || this.avenging?.isInvolved(npc) || this.conversation?.npc === npc || this.gangVisits?.isBusy(npc) || this.storyStaging?.isBusy(npc) || this.subplots?.isInvolved(npc)) continue;
      if (tooFarToDraw(here, npc.tile)) this.stopDrawing(npc);
    }
    const last = this.lastShownFrom;
    if (!force && last && Math.hypot(here.x - last.x, here.y - last.y) < NEARBY_MOVE_TILES) return;
    this.lastShownFrom = here;
    const shown = new Set(this.npcs.map((npc) => npc.definition.id));
    this.draw(peopleToShow(this.world, here, shown, new Set([...authored, ...held])));
  }

  /**
   * Draws these people as townsfolk, where they spend this part of the day,
   * or where `startAt` says (say, a town's gate for a newcomer).
   */
  private draw(ids: readonly string[], startAt?: (id: string, usual: { x: number; y: number }) => { x: number; y: number }): NpcSprite[] {
    if (ids.length === 0) return [];
    const authored = new Set(NPCS.map((def) => def.id));
    const only = { ...this.world, people: Object.fromEntries(ids.map((id) => [id, this.world.people[id]])) };
    const taken = [PLAYER_SPAWN, ...WILD_SPAWNS.flatMap((spawn) => spawn.tiles), ...this.npcs.map((npc) => npc.tile)];
    const drawn: NpcSprite[] = [];
    for (const def of townsfolkFor(only, this.grid, authored, taken)) {
      ensureCharacterTextures(this, def.id, def.appearance);
      const npc = new NpcSprite(this, { ...def, home: startAt ? startAt(def.id, def.home) : def.home });
      const remembered = this.npcStates.get(def.id);
      if (remembered) npc.npcState = remembered;
      this.npcs.push(npc);
      this.dailyLife.add(npc, this.time.now);
      drawn.push(npc);
    }
    this.dressTownsfolk();
    return drawn;
  }

  /**
   * A gang visit near the player is starting: anyone taking part who isn't
   * drawn yet appears, where they'd usually be if that's in view, or else
   * coming in through the gate of the shop's town.
   */
  private bringToVisit(ids: readonly string[], door: { x: number; y: number }): void {
    const here = this.playerTile();
    if (Math.hypot(door.x - here.x, door.y - here.y) > NEARBY_RULES.showWithinTiles) return;
    const shown = new Set(this.npcs.map((npc) => npc.definition.id));
    const missing = ids.filter((id) => this.world.people[id] && !shown.has(id) && !NPCS.some((def) => def.id === id));
    const town = WORLD_BUILDINGS.find((b) => b.door.x === door.x && b.door.y === door.y)?.townId;
    this.draw(missing, (_id, usual) => (tooFarToDraw(here, usual) && town ? gateOf(town) : usual));
  }

  /**
   * Draws the people a story scene needs, if they aren't drawn: someone far
   * off appears a short walk from the door (not at the town gate, so the
   * player isn't kept waiting while they cross town).
   */
  private bringForStory(ids: readonly string[], door: { x: number; y: number }): void {
    const shown = new Set(this.npcs.map((npc) => npc.definition.id));
    const missing = ids.filter((id) => id !== RIVAL_ID && this.world.people[id] && !shown.has(id) && !NPCS.some((def) => def.id === id));
    const near = this.walkFrom(door, STORY_APPROACH_TILES);
    // (Once the story's election is over they're one of the world's people, and may be out walking already.)
    if (ids.includes(RIVAL_ID) && !shown.has(RIVAL_ID) && !this.hallCast.some((npc) => npc.definition.id === RIVAL_ID)) this.showRival(near);
    if (ids.includes(RESEARCHER_ID)) this.showResearcherInTown(near);
    this.showStoryCast(ids.filter((id) => STORY_CAST.some((c) => c.id === id) && ![...this.hallCast, ...this.deskChief()].some((npc) => npc.definition.id === id)), near);
    this.draw(missing, (_id, usual) => (Math.hypot(usual.x - door.x, usual.y - door.y) > STORY_APPROACH_TILES ? near : usual));
  }

  /** A walkable tile about `steps` steps from a tile (fewer if the way is shut in). */
  private walkFrom(from: { x: number; y: number }, steps: number): { x: number; y: number } {
    let ring = [from];
    const seen = new Set([`${from.x},${from.y}`]);
    for (let step = 0; step < steps; step++) {
      const next: { x: number; y: number }[] = [];
      for (const cell of ring) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const tile = { x: cell.x + dx, y: cell.y + dy };
          const id = this.grid[tile.y]?.[tile.x];
          if (id === undefined || SOLID_TILES.includes(id) || seen.has(`${tile.x},${tile.y}`)) continue;
          seen.add(`${tile.x},${tile.y}`);
          next.push(tile);
        }
      }
      if (next.length === 0) break;
      ring = next;
    }
    return ring[0];
  }

  /**
   * Starts the story's next scene when it's ready (see story/martaOpening.ts):
   * not during a conversation, a battle or another scene.
   */
  private playStory(): void {
    // The goal makes way for a scene's speech bubbles, and comes back after it.
    if (this.storyStaging.isPlaying) this.ui.setObjective(null);
    // (Nor behind an open panel: the player may be in the middle of something there.)
    if (this.ui.openPopup || this.ui.isNewsOpen) return;
    if (this.storyStaging.isPlaying || this.rivalMenuOpen || this.conversation || this.inBattle || this.riding || this.time.now - this.storyCheckedAt < STORY_CHECK_MS) return;
    this.storyCheckedAt = this.time.now;
    if (isDead(this.story)) return this.wakeInTinStreet();
    if (this.isOwedStarter) this.martaWaits();
    // Chapter 2: remember the Crestview owners the player has threatened (they hire the rival later).
    this.story = noteThreats(this.world, this.story);
    this.story = noteArrival(this.world, this.story, this.townHere());
    this.story = noteMillwick(this.world, this.story, this.townHere());
    this.story = noteChapter3Cast(this.world, this.story);
    // Chapter 3 ends here if the player said no to the Weir Wolves' job (otherwise with the client's scene).
    const inChapter3 = this.story.chapter === 3;
    this.story = checkChapter3End(this.world, this.story);
    if (inChapter3 && this.story.chapter === 4) {
      this.announceChapter4();
      this.saveNow();
    }
    this.story = noteJuiceBar(this.world, this.story);
    // Chapter 4 ends once the player holds a seat and owns enough: Chapter 5 begins at once.
    const before = this.story.chapter;
    this.story = checkChapter4End(this.world, this.story);
    if (before === 4 && this.story.chapter === 5) {
      this.removeGuardian();
      this.ui.showNotice(
        'You hold a council seat and own a real stake in the county. That ends Chapter 4. The roadblocks are coming down and the giant at the Lagoon has wandered off: the whole map is open. Chapter 5: there is trouble in your town, councillor.',
        12000,
      );
      this.saveNow();
    }
    this.syncRoadblocks();
    this.noteBargainBought();
    if (this.placeFirstLegendary()) return;
    this.objective =
      (this.isOwedStarter ? freshStartObjective(this.world, this.story) : null) ??
      chapter1Objective(this.world, this.story, (this.world.people[PLAYER_ID].creatures?.length ?? 0) > 0) ??
      chapter2Objective(this.world, this.story) ??
      chapter3Objective(this.world, this.story) ??
      chapter4Objective(this.world, this.story) ??
      chapter5Objective(this.world, this.story, isInTownHall(this.playerTile())) ??
      this.legendGuardGoal() ??
      chapter6Objective(this.story) ??
      colosseumObjective(this.story) ??
      juiceObjective(this.world, this.story) ??
      ranchObjective(this.story, { inside: isInRanch(this.playerTile()) }) ??
      chapter7Objective(this.story, ({ floor, entrance }) => floor.some((c) => c.x === this.playerTile().x && c.y === this.playerTile().y) && !(entrance.x === this.playerTile().x && entrance.y === this.playerTile().y)) ??
      tournamentObjective(this.story, this.character) ??
      chapter8Objective(this.story, { aboard: isAboard(this.playerTile()), ledAwayAt: this.ledAway[1]?.tile ?? null, van: this.vanTile() }) ??
      islandObjective(this.story, { aboard: isAboard(this.playerTile()), ashore: isIslandPatch(this.playerTile()), buyerAt: this.buyer?.sprite.tile ?? null }) ??
      chapter9Objective(this.story, { inside: isInCouncil(this.playerTile()) }) ??
      hybridObjective(this.story, { inside: isInCouncil(this.playerTile()) }) ??
      chapter10Objective(this.world, this.story) ??
      graysObjective(this.story);
    this.ui.setObjective(this.subplots.isSpeaking ? null : (this.objective?.text ?? null));
    const shop = this.world.markets[OPENING_CAST.shopId];
    const next = nextOpeningScene(this.world, this.story, {
      hasCreature: (this.world.people[PLAYER_ID].creatures?.length ?? 0) > 0,
      nearShop: !!shop && isNear(this.player, buildingById(shop.buildingId).door),
    });
    if (next === 'skip') this.story = skipOpening(this.story);
    else if (next) {
      this.storyStaging.play(next, this.time.now);
      return;
    }
    // After the opening: the player's own business in Tin Street, and what the Crew and Voss do to it.
    this.story = noteBusiness(this.world, this.story);
    const downfall = nextDownfallScene(this.world, this.story, {
      name: this.character.name,
      isNear: (buildingId) => isNear(this.player, buildingById(buildingId).door),
    });
    if (downfall) {
      this.storyStaging.play(downfall, this.time.now);
      return;
    }
    // Chapter 2: Knuckles Barr greets the player at his pit door.
    const pitId = pitIn(this.world, CHAPTER_2_TOWN);
    const pitDoor = pitId ? buildingById(this.world.markets[pitId].buildingId).door : null;
    const knuckles = nextKnucklesScene(
      this.world,
      this.story,
      { name: this.character.name, playerGender: this.character.gender },
      !!pitDoor && isNear(this.player, pitDoor),
    );
    if (knuckles === 'skip') this.story = playedBeat(this.story, ROCK_BOTTOM_BEATS.knuckles);
    else if (knuckles) {
      this.storyStaging.play(knuckles, this.time.now);
      return;
    }
    // Chapter 2: after the first pit win, the rival walks up. "Do you remember me?"
    const rival = nextRivalScene(this.story, this.character, (buildingId) => isNear(this.player, buildingById(buildingId).door));
    if (rival) {
      this.storyStaging.play(rival, this.time.now);
      return;
    }
    // Chapter 2's end: once the player walks away from the pit, the rival comes back with the owners the player threatened.
    const betrayal = nextBetrayalScene(this.world, this.story, this.character, this.townHere(), () => this.nearestBuildingIn(CHAPTER_2_TOWN), !!pitDoor && isNear(this.player, pitDoor));
    if (betrayal) {
      this.storyStaging.play(betrayal, this.time.now);
      return;
    }
    // Chapter 3: Millwick's councillor, the Weir Wolves' hideout, and the double-cross.
    const hideout = this.story.chapter === 3 ? chapter3Hideout(this.world, this.story) : null;
    if (!hideout || !isNear(this.player, buildingById(hideout).door)) this.lostToWolves = null;
    const chapter3 = nextChapter3Scene(this.world, this.story, this.character, {
      townHere: this.townHere(),
      isNear: (buildingId) => isNear(this.player, buildingById(buildingId).door),
      isAt: (buildingId) => {
        const { door } = buildingById(buildingId);
        const here = this.playerTile();
        return Math.hypot(door.x - here.x, door.y - here.y) <= HIDEOUT_AT_TILES;
      },
      nearestBuilding: () => this.nearestBuildingIn(CHAPTER_3_TOWN),
      streetClear: !this.storyCastLeaving && !this.rivalLeaving,
      party: this.playerState.party.every(isKnockedOut) ? 'down' : partyNeedsHealing(this.playerState) ? 'hurt' : 'healed',
      justLost: this.lostToWolves,
    });
    if (chapter3) {
      this.storyStaging.play(chapter3, this.time.now);
      return;
    }
    // Chapter 4: an old catcher's rumour of a Legendary creature, once the player owns a business.
    const town = this.townHere();
    const rumour = town ? nextRumourScene(this.world, this.story, this.character, () => this.nearestBuildingIn(town)) : null;
    if (rumour) {
      this.storyStaging.play(rumour, this.time.now);
      return;
    }
    // Chapter 5: Claw & Order wreck shops in the player's town.
    const strike = nextStrikeScene(this.world, this.story, this.character, (buildingId) => isNear(this.player, buildingById(buildingId).door));
    if (strike) {
      this.storyStaging.play(strike, this.time.now);
      return;
    }
    // Chapter 6: the rival at the Colosseum.
    const nearColosseum = !!COLOSSEUM && isNear(this.player, COLOSSEUM.door);
    if (!nearColosseum) this.colosseumBackedDown = false;
    const colosseum = nextColosseumScene(this.story, this.character, {
      isNear: () => nearColosseum,
      hasCreature: this.playerState.party.length > 0,
      backedDown: this.colosseumBackedDown,
    });
    if (colosseum && !this.rivalLeaving) {
      this.storyStaging.play(colosseum, this.time.now);
      return;
    }
    // Chapter 7's end: the tournament, and the rival's attack.
    if (!nearColosseum) this.lostRound = false;
    const tournament = nextTournamentScene(this.story, this.character, {
      isNear: () => nearColosseum,
      hasCreature: this.playerState.party.length > 0,
      justLost: this.lostRound,
    });
    if (tournament && !this.storyCastLeaving && !this.rivalLeaving) {
      // By the time the fight with the rival is over, everyone else has run for it.
      if (tournament.beatId === TOURNAMENT_BEATS.ending) {
        for (const sprite of this.storyCastSprites) sprite.destroy();
        this.storyCastSprites = [];
      }
      this.storyStaging.play(tournament, this.time.now);
      return;
    }
    // Chapter 8's end: the island goes up, and the last scenes either side of it.
    if (fateOf(this.story) === 'reported' && isIslandPatch(this.playerTile()) && COUNCIL_BUILDING) {
      // The game was closed on the way to the capital: carry on from there.
      this.movePlayerTo(COUNCIL_BUILDING.door);
      this.placeChapter8();
    }
    if (isLaunchDue(this.story)) {
      this.destroyIsland();
      return;
    }
    const last = nextIslandScene(this.story, this.character, (buildingId) => isNear(this.player, buildingById(buildingId).door));
    if (last && !this.storyCastLeaving) {
      this.storyStaging.play(last, this.time.now);
      return;
    }
    // Chapter 9: the police, then the Council.
    const chapter9 = nextChapter9Scene(this.story, this.character, { inChamber: isInChamber(this.playerTile()) });
    if (chapter9 && !this.storyCastLeaving && !this.rivalLeaving) {
      // The Council stands at the very top of the room: look up, to make room for what they say.
      if (chapter9.beatId === CHAPTER_9_BEATS.council) this.lookUp(COUNCIL_LOOK_UP_TILES);
      this.storyStaging.play(chapter9, this.time.now);
      return;
    }
    const pets = nextHybridScene(this.story, this.character, { inChamber: isInChamber(this.playerTile()), hasCreature: this.playerState.party.length > 0 });
    if (pets && !this.storyCastLeaving && !this.riding) {
      this.lookUp(COUNCIL_LOOK_UP_TILES);
      this.storyStaging.play(pets, this.time.now);
      return;
    }
    // Chapter 10: the campaign, one town at a time, and then the debate.
    if (isRaceOn(this.story) && isDone(this.story, CHAPTER_10_BEATS.desk)) {
      this.story = skipEmptyTowns(this.world, startCampaign(this.world, this.story));
      const stop = nextCampaignScene(this.world, this.story, this.character, this.campaignContext());
      if (stop && !this.storyCastLeaving && !this.rivalLeaving && !this.riding) {
        this.storyStaging.play(stop, this.time.now);
        return;
      }
    }
    // The votes are in.
    const result = nextChapter10Scene(this.story, this.character);
    if (result && !this.storyCastLeaving && !this.rivalLeaving && isNear(this.player, buildingById(result.buildingId).door)) {
      this.storyStaging.play(result, this.time.now);
      return;
    }
    // ...and once they've sunk in, the Greys.
    if (this.playGrays()) return;
    // Chapter 8: the victory party.
    const party = nextPartyScene(this.story, this.character, () => nearColosseum);
    if (party && !this.storyCastLeaving && !this.rivalLeaving) {
      this.confettiOver(buildingById(party.buildingId).door);
      this.storyStaging.play(party, this.time.now);
      return;
    }
    // Chapter 6's end: the gang that sold the juice.
    const bar = juiceBar(this.world, this.story);
    const nearBar = !!bar && isNear(this.player, buildingById(bar).door);
    if (!nearBar) this.lostToSqueeze = false;
    const juice = nextJuiceScene(this.world, this.story, this.character, {
      isNear: () => nearBar,
      hasCreature: this.playerState.party.length > 0,
      justLost: this.lostToSqueeze,
    });
    if (juice && !this.storyCastLeaving) {
      this.storyStaging.play(juice, this.time.now);
      return;
    }
    // ...and what she gives away: the ranch, and the suits who come for its papers.
    this.ranch.refresh();
    if (grannyWaits(this.story)) return this.askAboutGranny();
    const suits = nextRanchScene(this.story, this.character, { inside: isInRanch(this.playerTile()), hasCreature: this.playerState.party.length > 0, price: ranchPrice(this.world).kind });
    if (suits) {
      this.storyStaging.play(suits, this.time.now);
      return;
    }
    this.playTownHallEnding();
    this.officerStepsIn();
    this.offerRide();
    if (!this.storyStaging.isPlaying && !this.conversation) this.sendMob();
  }

  // --- assassins (simulation/assassins.ts) ---

  /** Whether anybody could walk up to the player with a grudge now: nobody talking, no fight, and nothing the main story is doing. */
  private isStreetQuiet(): boolean {
    const here = this.playerTile();
    const busy = this.conversation || this.inBattle || this.naming || this.panicking || this.riding || this.caught || this.mob.length > 0 || this.ui.openPopup || this.ui.isNewsOpen || this.storyStaging.isPlaying || this.subplots.isSpeaking || this.subplots.isFighting;
    const scene = this.storyCastSprites.length > 0 || this.patrols.length > 0 || this.ledAway.length > 0 || this.rivalLeaving || isManhunt(this.story);
    return !busy && !scene && !isInTownHall(here) && !isInCouncil(here) && !isAboard(here) && !isIslandPatch(here) && !isInRanch(here);
  }

  /** Dead people's friends (simulation/avengers.ts), looking for the player. */
  private setUpAvengers(): void {
    this.avenging = new AvengerStage(this, {
      world: () => this.world,
      grid: () => this.grid,
      playerTile: () => this.playerTile(),
      isQuiet: () => this.isStreetQuiet() && !!this.townHere() && !this.hitman.isOut,
      isBlocked: (tile) => tile.x === this.playerTile().x && tile.y === this.playerTile().y,
      bring: (id, near) => {
        this.bringHitman(id, near);
        const npc = this.npcs.find((n) => n.definition.id === id);
        const taken = npc && (npc === this.guide || this.gangVisits.isBusy(npc) || this.storyStaging.isBusy(npc) || this.subplots.isInvolved(npc));
        return npc && !taken && findPath(this.grid, npc.tile, near) ? npc : null;
      },
      onFound: (avenger, npc) => {
        this.asking = avenger;
        npc.face(directionToward(npc.feetCenter, this.player.feetCenter));
        const team = this.avengersTeam(avenger);
        const { lines, choices } = avengerMenu(this.world, avenger, this.canFight() && team.length > 0);
        this.avengerSays(avenger, [...lines], choices);
      },
    });
  }

  private avengersTeam(avenger: Avenger): Defender[] {
    return (this.world.people[avenger.id]?.creatures ?? []).flatMap((creature, index) => (creature.health > 0 ? [{ kind: 'carried' as const, personId: avenger.id, index, creature }] : []));
  }

  private avengerSays(avenger: Avenger, lines: string[], choices: ChoiceOption[] = []): void {
    this.player.move(null);
    this.ui.setPrompt(null);
    const npc = this.npcs.find((n) => n.definition.id === avenger.id) ?? null;
    this.conversation = { kind: choices.length > 0 ? 'story-choice' : 'talk', npc, speaker: this.world.people[avenger.id]?.name ?? 'Somebody', subtitle: `Friend of the late ${avenger.victim}`, dialogue: new Conversation(lines, choices), heals: false };
    this.showCurrentLine();
  }

  private onAvengerChoice(answer: string): void {
    const avenger = this.asking;
    this.asking = null;
    if (!avenger || !avengersIn(this.world).includes(avenger)) return;
    const over = (how: 'told' | 'silent' | 'beaten-out', lines: readonly string[]) => {
      this.world = answerAvenger(this.world, avenger, how).world;
      this.afterPlayerAction();
      this.avengerSays(avenger, [...lines]);
    };
    if (answer === 'told') return over('told', AVENGER_SAYS.told(this.world, avenger));
    if (answer !== 'fight') return over('silent', AVENGER_SAYS.silent);
    const team = this.avengersTeam(avenger);
    this.fightGang(team, this.world.people[avenger.id].name, (won, after) => {
      team.forEach((d, i) => {
        this.world = afterDefence(this.world, d, after[i] ?? d.creature, !won, 0);
      });
      over(won ? 'silent' : 'beaten-out', won ? AVENGER_SAYS.won : AVENGER_SAYS.beatenOut(this.world, avenger));
    });
  }

  private setUpHitman(): void {
    this.auction = new AuctionStage(this, {
      story: () => this.story,
      playerTile: () => this.playerTile(),
      auctioneer: () => this.guests.find((g) => g.definition.name === AUCTIONEER) ?? null,
      isQuiet: () => !this.conversation && !this.inBattle && !this.riding && !this.ui.openPopup && !this.storyStaging.isPlaying,
    });
    const council = COUNCIL_BUILDING?.door ?? this.playerTile();
    this.graysAt = 0;
    this.grays = new GraysStage(this, council, () => this.story, () => this.world);
    if (this.grays.isHere) this.unmaskSwingle();
    this.ranch = new RanchStage(this, {
      story: () => this.story,
      playerTile: () => this.playerTile(),
      vanTile: () => this.juiceVanTile(),
      person: (character, home) => this.storyPerson(character, home, 'down'),
      isQuiet: () => !this.conversation && !this.inBattle && !this.riding && !this.ui.openPopup && !this.storyStaging.isPlaying,
      onFading: () => this.ui.showNotice(Ranch.FADING, 7000),
    });
    this.hitman = new HitmanStage(this, {
      world: () => this.world,
      grid: () => this.grid,
      playerTile: () => this.playerTile(),
      sprites: () => this.npcs,
      isQuiet: () => this.isStreetQuiet(),
      isTaken: (npc) => npc === this.guide || this.conversation?.npc === npc || this.gangVisits.isBusy(npc) || this.storyStaging.isBusy(npc) || this.subplots.isInvolved(npc),
      bring: (id, near) => this.bringHitman(id, near),
      isWatched: (at) => this.watchingOfficer(at) !== null,
      isBlocked: (tile) => tile.x === this.playerTile().x && tile.y === this.playerTile().y,
      onPlayerStruck: (contract) => this.struckByHitman(contract),
      onStruck: (contract) => {
        const roll = () => {
          const dice = rollDice(this.world);
          this.world = { ...this.world, rngSeed: dice.world.rngSeed };
          return dice.roll;
        };
        const victim = this.npcs.find((n) => n.definition.id === contract.targetId);
        const { world, events, spotted, fought } = carryOut(this.world, contract, roll);
        // (The dice were rolled along the way: their seed is the newer one.)
        this.world = { ...world, rngSeed: this.world.rngSeed };
        const killed = !this.world.people[contract.targetId];
        if (killed && victim) victim.once('gone', () => this.npcs.includes(victim) && this.stopDrawing(victim));
        this.afterPlayerAction();
        this.time.delayedCall(HIT_NEWS_MS, () => events.forEach((e) => this.ui.showNotice(this.describeEvent(e), 7000)));
        return { killed, spotted, fought };
      },
    });
  }

  /** The assassin turns up a short walk away, just out of view if there's a way in from there. */
  private bringHitman(id: string, near: { x: number; y: number }): void {
    if (this.npcs.some((n) => n.definition.id === id)) return;
    let best: { x: number; y: number } | null = null;
    for (let i = 0; i < 24 && !best; i++) {
      const at = { x: near.x + Math.round(Math.cos((i / 12) * Math.PI) * (i < 12 ? 13 : 8)), y: near.y + Math.round(Math.sin((i / 12) * Math.PI) * (i < 12 ? 10 : 6)) };
      const tile = this.grid[at.y]?.[at.x];
      if (tile === undefined || SOLID_TILES.includes(tile)) continue;
      const route = findPath(this.grid, near, at);
      if (route && route.length <= HITMAN_WALK_TILES) best = at;
    }
    if (best) this.draw([id], () => best!);
  }

  private hitmanSays(contract: Contract, lines: string[], choices: ChoiceOption[] = []): void {
    const npc = this.npcs.find((n) => n.definition.id === contract.assassinId) ?? null;
    this.player.move(null);
    this.ui.setPrompt(null);
    this.conversation = {
      kind: choices.length > 0 ? 'story-choice' : 'talk',
      npc,
      speaker: this.world.people[contract.assassinId]?.name ?? 'The stranger',
      subtitle: 'Definitely not an assassin',
      dialogue: new Conversation(lines, choices),
      heals: false,
    };
    this.showCurrentLine();
  }

  /** The player got to them first: it's a fair fight. */
  private confrontHitman(contract: Contract, npc: NpcSprite): void {
    this.confronted = contract;
    npc.halt();
    npc.face(directionToward(npc.feetCenter, this.player.feetCenter));
    const species = this.hitman.speciesId;
    const { lines, choices } = confrontMenu(this.world, contract, species ? getSpecies(species).name : 'creature', this.canFight());
    this.hitmanSays(contract, lines, choices);
  }

  /** The assassin the player could shout about now: on the screen, not working for them, and with a creature on its feet to fight them with. */
  private get assassinToShoutAt(): { contract: Contract; npc: NpcSprite } | null {
    const seen = this.hitman.inView;
    return seen && seen.contract.hirerId !== PLAYER_ID && this.canFight() && this.isStreetQuiet() ? seen : null;
  }

  /**
   * The player shouts (the user, 2026-12-29). There's no creeping up on them now, so their creatures keep the
   * health they have. If it was somebody else the assassin wanted, the player fights in their place.
   */
  private shoutAtHitman(): void {
    const seen = this.assassinToShoutAt;
    if (!seen) return;
    const { contract, npc } = seen;
    this.player.move(null);
    this.ui.setPrompt(null);
    npc.halt();
    npc.face(directionToward(npc.feetCenter, this.player.feetCenter));
    this.panicking = npc;
    new SpeechBubble(this, this.player, Phaser.Utils.Array.GetRandom([...STREET.shouts]), HIT_LANDS_MS + 600);
    const { name } = this.world.people[contract.assassinId];
    const target = this.world.people[contract.targetId]?.name;
    this.ui.showNotice(contract.targetId === PLAYER_ID ? `${name} was coming for you! Your creatures are ready.` : `${name} was after ${target}, not you. Now it’s you they’re fighting.`, 5000);
    this.time.delayedCall(HIT_LANDS_MS, () => {
      this.panicking = null;
      // (It may have been settled in the meantime, if that was the end of the day.)
      if (contractsIn(this.world).some((c) => c.targetId === contract.targetId && c.assassinId === contract.assassinId)) this.fightHitman(contract);
    });
  }

  private onHitmanChoice(answer: string): void {
    const contract = this.confronted;
    this.confronted = null;
    if (contract && answer === 'fight' && contractsIn(this.world).includes(contract)) return this.fightHitman(contract);
    if (contract?.targetId !== PLAYER_ID) this.hitman.wave();
  }

  /** Their creature got there first: the player's are hurt before the fight begins. */
  private struckByHitman(contract: Contract): void {
    this.player.move(null);
    if (!this.canFight()) return this.loseToHitman(contract);
    this.playerState = { ...this.playerState, party: ambushed(this.playerState.party, Math.random) };
    this.panicking = this.npcs.find((n) => n.definition.id === contract.assassinId) ?? null;
    this.ui.showNotice(`An assassin! ${this.world.people[contract.assassinId].name}’s creature got to yours before you turned round!`, 5000);
    this.time.delayedCall(HIT_LANDS_MS, () => {
      this.panicking = null;
      this.fightHitman(contract);
    });
  }

  private fightHitman(contract: Contract): void {
    const mine = contract.targetId === PLAYER_ID;
    const team = hitTeam(this.world, contract, this.playerState.party);
    this.fightGang(
      team,
      this.world.people[contract.assassinId].name,
      (won, after) => {
        team.forEach((d, i) => {
          if (d.kind === 'carried' && d.index >= 0) this.world = afterDefence(this.world, d, after[i] ?? d.creature, !won, 0);
        });
        if (!won) {
          if (mine) return this.loseToHitman(contract);
          // They carry on with what they came for.
          this.saveNow();
          this.ui.showNotice(`${this.world.people[contract.assassinId].name} steps over you and gets on with it.`, 5000);
          return;
        }
        const lines = hitmanBeatenLines(this.world, contract);
        this.world = sawOff(this.world, contract, PLAYER_ID).world;
        this.hitman.end();
        const saved = this.npcs.find((n) => n.definition.id === contract.targetId);
        if (saved && !saved.isIndoors) new SpeechBubble(this, saved, Phaser.Utils.Array.GetRandom([...STREET.thanks]), 4000);
        this.afterPlayerAction();
        this.hitmanSays(contract, lines);
      },
      { noRetreat: mine },
    );
  }

  /** The player's the one who's been paid (simulation/playerHits.ts). */
  private doTheJob(contract: Contract, npc: NpcSprite): void {
    if (this.watchingOfficer()) return this.ui.showNotice(DEED.watched, 4000);
    if (!this.canFight()) return this.ui.showNotice(DEED.unarmed, 4000);
    const { name, townId } = this.world.people[contract.targetId];
    const settle = ({ world, events }: { world: WorldState; events: readonly WorldEvent[] }) => {
      this.world = world;
      this.afterPlayerAction();
      this.time.delayedCall(HIT_NEWS_MS, () => events.forEach((e) => this.ui.showNotice(this.describeEvent(e), 8000)));
    };
    const officerId = Object.keys(this.world.officers).filter((id) => this.world.people[id]?.townId === townId).sort()[0];
    // The coast was clear. Then somebody came round the corner, as they do for anybody else.
    if (officerId && Math.random() * 100 < ASSASSIN_RULES.caughtPercent) return settle(caughtInTheAct(this.world, contract, officerId));
    const spotted = Math.random() * 100 < ASSASSIN_RULES.spottedPercent;
    const team = targetsTeam(this.world, contract, spotted, Math.random);
    npc.halt();
    const gone = () => {
      if (contract.gangId === WOLVES_ID) this.story = noteWolfJob(this.story, 'done');
      settle(killed(this.world, contract));
      this.countForBadge('assassinations');
      floatOff(this, npc, () => this.npcs.includes(npc) && this.stopDrawing(npc));
    };
    if (team.length === 0) {
      this.cameras.main.shake(200, 0.006);
      return gone();
    }
    this.ui.showNotice(spotted ? `${name} saw you coming!` : `${name} never saw it coming.`, 4000);
    this.fightGang(team, name, (won, after) => {
      team.forEach((d, i) => {
        if (d.kind === 'carried') this.world = afterDefence(this.world, d, after[i] ?? d.creature, !won, 0);
      });
      if (won) return gone();
      settle(sawOff(this.world, contract));
      new SpeechBubble(this, npc, Phaser.Utils.Array.GetRandom([...DEED.lost]), 4000);
    });
  }

  /** Left for dead: whoever sent them has the lot (`stripPlayer`). */
  private loseToHitman(contract: Contract): void {
    // Nobody has ever managed it on a vampire.
    if (isBitten(this.world)) {
      const { name } = this.world.people[contract.assassinId];
      this.world = sawOff(this.world, contract, PLAYER_ID).world;
      this.playerState = healParty(this.playerState);
      this.hitman.end();
      this.afterPlayerAction();
      return this.ui.showNotice(CANT_KILL.replace('{name}', name), 8000);
    }
    const lost = stripPlayer(this.world, contract);
    const lines = strippedLines(this.world, contract, lost);
    this.world = lost.world;
    this.playerState = healParty(this.playerState);
    this.hitman.end();
    this.refreshBuildingLabels();
    // With no Marta to go to, they pick themselves up where they fell.
    if (this.world.people[MARTA_ID]) this.story = died(this.story);
    this.afterPlayerAction();
    this.storyCheckedAt = -Infinity;
    this.hitmanSays(contract, lines);
  }

  /** Dead, and then not: the player wakes up in Tin Street, where Marta is waiting outside the shop with a new starter. */
  private wakeInTinStreet(): void {
    this.travel(WAKING, () => {
      this.story = wokeUp(this.story);
      this.movePlayerTo(PLAYER_SPAWN);
      this.player.face('up');
      this.martaWaits(true);
    }, () => undefined);
  }

  /** Whether Marta has a new starter for the player, and they've room for it. */
  private get isOwedStarter(): boolean {
    return wantsStarter(this.story) && !!this.world.people[MARTA_ID] && !isPartyFull(this.playerState);
  }

  /** Marta stays out of doors, by the shop, until she's seen the player (`bring`: puts her there). */
  private martaWaits(bring = false): void {
    const marta = this.npcs.find((n) => n.definition.id === MARTA_ID);
    if (!marta) return;
    const { home } = marta.definition;
    if (!bring && !marta.isIndoors && Math.hypot(marta.tile.x - home.x, marta.tile.y - home.y) < 1) return;
    if (marta.isIndoors) marta.comeOutdoors();
    marta.halt();
    marta.body?.reset((home.x + 0.5) * TILE_SIZE, (home.y + 0.5) * TILE_SIZE);
    marta.setDepth(marta.y);
  }

  // --- the uprising (simulation/uprising.ts) ---

  /** The mob finds the player, wherever they are, unless they're somewhere only the story goes or in the middle of something. */
  private sendMob(): void {
    if (!isMobOut(this.world)) return;
    const here = this.playerTile();
    const busy = this.subplots.isSpeaking || this.subplots.isFighting || this.panicking || this.naming || this.storyCastSprites.length > 0 || this.patrols.length > 0 || this.ledAway.length > 0 || this.rivalLeaving || isManhunt(this.story);
    if (busy || isInTownHall(here) || isInCouncil(here) || isAboard(here) || isIslandPatch(here) || isInRanch(here)) return;
    const town = this.nearestTown();
    const buildingId = this.nearestBuildingIn(town);
    const mob = mobFrom(this.world, town, (id) => !NPCS.some((def) => def.id === id) && id !== RIVAL_ID && id !== RESEARCHER_ID);
    if (!buildingId || mob.length === 0) return;
    this.mob = mob;
    this.storyStaging.play(uprisingScene(this.world, mob, buildingId, this.character.name), this.time.now);
  }

  /** The mob's leader says something, or asks. */
  private mobSays(lines: string[], choices: ChoiceOption[] = []): void {
    const leader = this.npcs.find((npc) => npc.definition.id === this.mob[0]) ?? null;
    this.player.move(null);
    this.ui.setPrompt(null);
    this.conversation = {
      kind: choices.length > 0 ? 'story-choice' : 'talk',
      npc: leader,
      speaker: this.world.people[this.mob[0]]?.name ?? 'The people',
      subtitle: 'The uprising',
      dialogue: new Conversation(lines, choices),
      heals: false,
    };
    this.showCurrentLine();
  }

  private askToSign(): void {
    // (They may have sold up, or the day may have turned, while everyone was talking.)
    if (isMobOut(this.world)) this.mobSays([demandLine(this.world, this.character.name)], demandChoices());
  }

  private onUprisingChoice(answer: string): void {
    if (answer === 'sign') return this.settleUprising('signed', signedLines());
    if (!this.playerState.party.some((creature) => !isKnockedOut(creature))) return this.settleUprising('lost', beatingLines(false));
    const foes = mobTeam(this.world, this.playerState.party).map((creature, index) => ({ kind: 'carried' as const, personId: this.mob[index % this.mob.length], index: 0, creature }));
    this.fightGang(foes, 'The mob', (won) => {
      if (!won) return this.settleUprising('lost', beatingLines(true));
      const { world, event } = beatMob(this.world);
      this.world = world;
      this.afterPlayerAction();
      this.mobSays([...beatenLines(), `(${this.describeEvent(event)})`]);
    });
  }

  /** The player signs, one way or the other. */
  private settleUprising(act: 'signed' | 'lost', lines: string[]): void {
    const handout = signOver(this.world, act);
    this.world = handout.world;
    if (act === 'lost') this.playerState = healParty(this.playerState);
    this.refreshBuildingLabels();
    this.refreshGuards();
    this.afterPlayerAction();
    this.mobSays([...lines, `(${handoutNotice(this.world, handout)})`]);
  }

  /** Chapter 5's opening ends when the player buys one of the wrecks, from the bargains page or from its owner. */
  private noteBargainBought(): void {
    const before = isDone(this.story, CHAPTER_5_BEATS.firstBargain);
    this.story = noteChapter5(this.world, this.story);
    if (before || !isDone(this.story, CHAPTER_5_BEATS.firstBargain)) return;
    this.townHallTaken();
  }

  /** The opening is over: the gang takes Town Hall. */
  private townHallTaken(): void {
    this.placeHallGuards();
    this.ui.showNotice(`Your first distressed business! It's shut until the builders have repaired it. But what's that noise? ${TOWN_HALL_GANG.name} have stormed Town Hall, with your fellow councillors inside!`, 12000);
    this.saveNow();
  }

  // --- inside Town Hall (story/townHall.ts, world/townHallRoom.ts) ---

  /** Puts the gang members the player hasn't beaten in Town Hall's gaps, each with a barrier so nobody walks round them. */
  private placeHallGuards(): void {
    for (const { guard, tile } of [...guardsInTownHall(this.story), ...crewAboard(this.story), ...guardsInCouncil(this.story), ...handsOnRanch(this.story)]) {
      if (this.hallBarriers.has(guard.id)) continue;
      ensureCharacterTextures(this, guard.id, guard.appearance);
      const sprite = new NpcSprite(this, {
        id: guard.id,
        name: guard.name,
        occupation: guard.occupation,
        home: tile,
        facing: isCrew(guard.id) ? 'left' : 'down',
        appearance: guard.appearance,
        dialogue: { firstMeeting: guard.challenge, returning: [] },
      });
      this.trainers.push({ trainer: guard, sprite });
      this.blockWay(guard.id, tile);
    }
  }

  /** Nobody walks round whoever stands here, until they're beaten. */
  private blockWay(id: string, tile: { x: number; y: number }): void {
    if (this.hallBarriers.has(id)) return;
    const zone = this.add.zone(tile.x * TILE_SIZE, tile.y * TILE_SIZE, TILE_SIZE, TILE_SIZE).setOrigin(0);
    this.physics.add.existing(zone, true);
    this.hallBarriers.set(id, { zone, collider: this.physics.add.collider(this.player, zone) });
  }

  private clearWay(id: string): void {
    const barrier = this.hallBarriers.get(id);
    barrier?.collider.destroy();
    barrier?.zone.destroy();
    this.hallBarriers.delete(id);
  }

  /** Whether the player is at the door of the Town Hall the gang holds. */
  private atTownHallDoor(): boolean {
    const hall = heldTownHall(this.story);
    const here = this.playerTile();
    return !!hall && townHallState(this.story, this.world.day) !== 'ruins' && Math.abs(hall.door.x - here.x) <= 1 && Math.abs(hall.door.y - here.y) <= 1;
  }

  /** Puts the player on a tile somewhere else, at once. */
  private movePlayerTo(tile: { x: number; y: number }): void {
    const x = (tile.x + 0.5) * TILE_SIZE;
    const y = (tile.y + 0.5) * TILE_SIZE;
    this.player.setPosition(x, y);
    this.player.body?.reset(x, y);
    this.storyCheckedAt = -Infinity;
  }

  private enterTownHall(): void {
    this.movePlayerTo(TOWN_HALL_ENTRANCE);
    this.player.face('up');
    this.ui.showNotice('You slip in through the front doors of Town Hall.', 2500);
  }

  /** Stepping on the doormat takes the player back out to the street. */
  private leaveTownHall(): void {
    const here = this.playerTile();
    if (here.x !== TOWN_HALL_EXIT.x || here.y !== TOWN_HALL_EXIT.y) return;
    const hall = heldTownHall(this.story);
    this.movePlayerTo(hall ? hall.door : PLAYER_SPAWN);
    this.player.face('down');
    this.ui.showNotice('You step back out into the street.', 2500);
  }

  /** Draws the Duchess, her Terragator and the hostages at the back of the room, while she waits there. */
  private placeHallCast(): void {
    if (!duchessWaits(this.story) || this.hallCast.length > 0) return;
    const add = (id: string, name: string, occupation: string, appearance: typeof DUCHESS.appearance, home: { x: number; y: number }, facing: 'left' | 'down') => {
      ensureCharacterTextures(this, id, appearance);
      this.hallCast.push(new NpcSprite(this, { id, name, occupation, home, facing, appearance, dialogue: { firstMeeting: [], returning: [] } }));
    };
    add(DUCHESS.id, DUCHESS.name, DUCHESS.occupation, DUCHESS.appearance, TOWN_HALL_BOSS, 'down');
    const held = hostages(this.world, this.story).slice(0, HOSTAGES_DRAWN);
    held.forEach((id, i) => {
      const person = this.world.people[id];
      add(hostageSpriteId(id), person.name, 'Politician', NPCS.find((def) => def.id === id)?.appearance ?? appearanceFor(id, person), TOWN_HALL_HOSTAGES[i], 'left');
    });
    if (held.length === 0) add(SPARE_POLITICIAN.id, SPARE_POLITICIAN.name, SPARE_POLITICIAN.occupation, SPARE_POLITICIAN.appearance, TOWN_HALL_HOSTAGES[0], 'left');
    this.drawPrecious(TOWN_HALL_BEAST);
    // Nobody gets past the Terragator to the hostages, or walks through the Duchess.
    const zone = this.add.zone((TOWN_HALL_BOSS.x + 1) * TILE_SIZE, (TOWN_HALL_BOSS.y - 1) * TILE_SIZE, 6 * TILE_SIZE, 4 * TILE_SIZE).setOrigin(0);
    this.physics.add.existing(zone, true);
    this.hallCastBarriers = [this.physics.add.collider(this.player, zone), this.physics.add.collider(this.player, this.hallCast[0]), zone];
  }

  private dropHallCastBarriers(): void {
    for (const barrier of this.hallCastBarriers) barrier.destroy();
    this.hallCastBarriers = [];
  }

  /** The Terragator, many times its usual size, breathing slowly. */
  private drawPrecious(tile: { x: number; y: number }): void {
    this.precious?.destroy();
    const x = (tile.x + 0.5) * TILE_SIZE;
    const y = (tile.y + 0.5) * TILE_SIZE;
    this.precious = this.add.image(x, y, creatureTextureKey(PRECIOUS.speciesId)).setScale(PRECIOUS.scale).setFlipX(true).setDepth(y + TILE_SIZE);
    this.tweens.add({ targets: this.precious, scaleY: PRECIOUS.scale * 1.06, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  /** It lunges at the hostages, and the room shakes. */
  private preciousRoars(): void {
    this.cameras.main.shake(700, 0.01);
    this.cameras.main.flash(250, 120, 10, 10);
    if (!this.precious) return;
    this.tweens.add({ targets: this.precious, x: this.precious.x + TILE_SIZE, scaleX: PRECIOUS.scale * 1.25, duration: 160, yoyo: true, repeat: 2, ease: 'Quad.out' });
    for (const npc of this.hallCast) if (npc.definition.id !== DUCHESS.id) this.tweens.add({ targets: npc, x: npc.x + 2, duration: 50, yoyo: true, repeat: 14 });
  }

  /** The Duchess, her Terragator and the hostages leave, fading away. */
  private clearHallCast(): void {
    this.dropHallCastBarriers();
    for (const npc of this.hallCast) this.tweens.add({ targets: npc, alpha: 0, duration: 700, onComplete: () => npc.destroy() });
    this.hallCast = [];
    this.sendPreciousOff();
  }

  private sendPreciousOff(): void {
    const image = this.precious;
    this.precious = null;
    if (image) this.tweens.add({ targets: image, alpha: 0, duration: 700, onComplete: () => image.destroy() });
  }

  /** Chapter 5's ending, when its next scene is ready (story/townHallChoice.ts). */
  private playTownHallEnding(): void {
    const here = this.playerTile();
    const atBack = isAtTownHallBack(here);
    if (!atBack) this.thinkingItOver = false;
    const interrupted = endIfInterrupted(this.story);
    if (interrupted !== this.story) {
      this.story = interrupted;
      this.saveNow();
    }
    const scene = nextTownHallScene(this.world, this.story, this.character, { atBack, thinking: this.thinkingItOver });
    if (!scene) return;
    if (scene.beatId === TOWN_HALL_SCENES.demolition) this.gatherOutsideTownHall();
    this.storyStaging.play(scene, this.time.now);
  }

  /** Everyone walks out: the player stands in the street with a good view of Town Hall, and the Terragator at its door. */
  private gatherOutsideTownHall(): void {
    const hall = heldTownHall(this.story);
    if (!hall) return;
    this.dropHallCastBarriers();
    for (const npc of this.hallCast) npc.destroy();
    this.hallCast = [];
    const { door } = hall;
    // Which way the door faces: up the map in some towns, down it in others.
    const out = door.y === hall.y ? -1 : 1;
    // Past the 4 tiles in which a scene gathers at the door itself: nobody should stand under it.
    const spots: { x: number; y: number }[] = [];
    for (let y = 1; y <= 6; y++) for (let x = -6; x <= 6; x++) if (Math.hypot(x, y) > 4.5) spots.push({ x: door.x + x, y: door.y + y * out });
    // As straight out from the door as there's room for, then as near as can be.
    const awkward = (s: { x: number; y: number }) => 2 * Math.abs(s.x - door.x) + Math.abs(s.y - door.y);
    spots.sort((a, b) => awkward(a) - awkward(b));
    const street = spots.find((s) => !SOLID_TILES.includes(this.grid[s.y]?.[s.x]) && (findPath(this.grid, door, s)?.length ?? Infinity) <= 14);
    this.movePlayerTo(street ?? this.walkFrom(door, 6));
    this.player.face(out === 1 ? 'up' : 'down');
    this.drawPrecious({ x: door.x, y: door.y + out });
    // The view moves halfway to the building, so all of it is on screen when it goes.
    const middle = { x: (hall.x + hall.width / 2) * TILE_SIZE, y: (hall.y + hall.height / 2) * TILE_SIZE };
    this.cameras.main.setFollowOffset((this.player.x - middle.x) / 2, (this.player.y - middle.y) / 2);
  }

  /** The Terragator sits on Town Hall. It comes down, with every politician in town inside. */
  private demolishTownHall(): void {
    const hall = heldTownHall(this.story);
    if (!hall) return;
    ({ world: this.world, story: this.story } = bringDownTownHall(this.world, this.story));
    const next = this.grid.map((row) => [...row]);
    const destroyed: { x: number; y: number }[] = [];
    for (let y = hall.y; y < hall.y + hall.height; y++) {
      for (let x = hall.x; x < hall.x + hall.width; x++) {
        if (next[y][x] !== TILE.WALL) continue;
        next[y][x] = TILE.RUBBLE;
        destroyed.push({ x, y });
      }
    }
    this.grid = next;
    const center = { x: (hall.x + hall.width / 2) * TILE_SIZE, y: (hall.y + hall.height / 2) * TILE_SIZE };
    if (this.precious) {
      this.tweens.killTweensOf(this.precious);
      this.tweens.add({ targets: this.precious, x: center.x, y: center.y, scale: PRECIOUS.scale * 1.4, duration: 350, ease: 'Back.in' });
    }
    playPowerEffect(this, 'earth', { center, radiusTiles: 5, destroyed, showDestroyed: ({ x, y }) => this.ground.putTileAt(this.grid[y][x], x, y) });
    this.cameras.main.shake(1200, 0.015);
    // The dead vanish from the streets at once, and the building's roof goes with its walls.
    this.comeAndGo();
    this.refreshBuildingLabels();
    this.afterPlayerAction();
  }

  /** What follows each of the ending's scenes: the choice, or the end of the chapter. */
  private afterTownHallScene(scene: StagedScene): void {
    if (scene.beatId === TOWN_HALL_SCENES.standoff || scene.beatId === TOWN_HALL_SCENES.standoffAgain) {
      this.askSide();
      return;
    }
    if (scene.beatId === TOWN_HALL_SCENES.demolition) {
      this.cameras.main.setFollowOffset(0, 0);
      this.sendPreciousOff();
      this.sendStoryCastOff(this.playerTile());
      this.ui.showNotice('That ends Chapter 5. You sided with Claw & Order: the water Legendary is somewhere in the Blue Lagoon. The council is now hiring. Chapter 6: go and find it.', 14000);
      return;
    }
    this.clearHallCast();
    this.ui.showNotice('That ends Chapter 5. You saved the politicians: the fire Legendary is somewhere in the Volcano. Chapter 6: go and find it.', 14000);
  }

  /** Duchess Vane asks the player to pick a side. */
  private askSide(): void {
    this.openMenu('story-choice', DUCHESS.name, SIDE_PROMPT, [
      { id: 'side:politicians', label: SIDE_LABELS.politicians },
      { id: 'side:gang', label: SIDE_LABELS.gang },
      { id: 'side:later', label: SIDE_LABELS.later },
    ]);
  }

  private onSideChoice(id: string): void {
    if (id === 'side:politicians') {
      this.challenge(DUCHESS, this.hallCast.find((npc) => npc.definition.id === DUCHESS.id)!);
      // (Not ready to fight, or beaten: she waits until the player has gone away and come back.)
      this.thinkingItOver = true;
    } else if (id === 'side:gang') {
      this.openMenu('story-choice', DUCHESS.name, GANG_SURE_PROMPT, [
        { id: 'side:later', label: GANG_SURE_LABELS.no },
        { id: 'side:gang-sure', label: GANG_SURE_LABELS.yes },
      ]);
    } else if (id === 'side:gang-sure') {
      this.story = takeSide(this.story, 'gang');
      this.storyCheckedAt = -Infinity;
      this.saveNow();
    } else {
      this.thinkingItOver = true;
      this.ui.showNotice('Duchess Vane waits. Walk away and come back when you have decided.', 5000);
    }
  }

  /** After the fight with the Duchess: won, the politicians go free (their scene follows). Lost, nothing is taken. */
  private endDuchessFight(won: boolean): void {
    if (!won) {
      this.ui.showNotice('Precious sits on your last creature until you give up. Heal your creatures, then come back and try again.', 8000);
      return;
    }
    this.story = takeSide(this.story, 'politicians');
    this.storyCheckedAt = -Infinity;
    this.conversation = {
      kind: 'talk',
      npc: this.hallCast.find((npc) => npc.definition.id === DUCHESS.id) ?? null,
      speaker: DUCHESS.name,
      subtitle: DUCHESS.occupation,
      dialogue: new Conversation(DUCHESS.beaten.map((line) => line.replace('{name}', this.character.name))),
      heals: false,
    };
    this.showCurrentLine();
  }

  /** After a fight in Town Hall: beaten, they step aside for good and the way on is open. Lost, and nothing is taken. */
  private endHallFight(guard: RoadTrainer, won: boolean): void {
    const met = this.trainers.find((t) => t.trainer.id === guard.id);
    // Aboard the submarine there's soup after every fight.
    const aboard = isCrew(guard.id);
    // And in the Presidential building there are biscuits.
    const council = isPresidentialGuard(guard.id);
    // And on the ranch, the researcher.
    const ranch = isRanchHand(guard.id);
    if (aboard || council || ranch) this.playerState = healParty(this.playerState);
    if (!won || !met) {
      if (ranch) {
        this.partyWasDown = true;
        this.ui.showNotice(Ranch.LOST_HERE.replace('{name}', guard.name).replace('{researcher}', researcherOf(this.story)?.name ?? 'the researcher'), 8000);
        return;
      }
      if (aboard || council) {
        this.ui.showNotice(council ? BISCUITS.lost : SOUP.lost, 7000);
        return;
      }
      this.ui.showNotice(`${guard.name} is still in the way. Heal your creatures and come back: anyone you've beaten stays beaten.`, 7000);
      return;
    }
    this.story = ranch ? beatRanchHand(this.story, guard.id) : aboard ? beatCrew(this.story, guard.id) : council ? beatPursuer(this.story, guard.id) : beatTrainer(this.story, guard.id);
    if (aboard) this.noticeAfterTalk = SOUP.won;
    if (council) this.noticeAfterTalk = BISCUITS.won;
    const barrier = this.hallBarriers.get(guard.id);
    barrier?.collider.destroy();
    barrier?.zone.destroy();
    this.conversation = {
      kind: 'talk',
      npc: met.sprite,
      speaker: guard.name,
      subtitle: guard.occupation,
      dialogue: new Conversation(guard.beaten),
      heals: false,
      then: 'trainer-leaves',
      trainerId: guard.id,
    };
    this.showCurrentLine();
  }

  /** The building in a town whose door is nearest the player (where a story scene gathers round them). */
  private nearestBuildingIn(townId: string): string | null {
    const here = this.playerTile();
    let best: { id: string; distance: number } | null = null;
    for (const b of WORLD_BUILDINGS) {
      if (b.townId !== townId) continue;
      const distance = Math.hypot(b.door.x - here.x, b.door.y - here.y);
      if (!best || distance < best.distance) best = { id: b.id, distance };
    }
    return best?.id ?? null;
  }

  // --- Chapter 6: the researcher and the first Legendary (story/firstLegendary.ts) ---

  /**
   * Puts out the sleeping Legendary and the researcher beside its hollow.
   * The first time the player comes near, they make the researcher, as they
   * did the rival. True if that screen has opened.
   */
  private placeFirstLegendary(): boolean {
    const legend = firstLegendary(this.story);
    if (!legend) return false;
    for (const asleep of legendsAsleep(this.story)) {
      this.placeLegendGuards(asleep);
      if (this.legends.has(asleep.speciesId)) continue;
      const { bed } = asleep.hollow;
      const middle = { x: (bed.x + bed.width / 2) * TILE_SIZE, y: (bed.y + bed.height / 2) * TILE_SIZE };
      // (Drawn a tile low, so it never covers the player standing before it.)
      const image = this.add.image(middle.x, middle.y + TILE_SIZE, creatureTextureKey(asleep.speciesId)).setScale(4).setDepth((bed.y + bed.height) * TILE_SIZE);
      // Asleep: it only breathes.
      this.tweens.add({ targets: image, scaleY: 4.2, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      if (asleep.element === 'air') this.drawStolenVan((bed.x - 2) * TILE_SIZE, bed.y * TILE_SIZE);
      const zone = this.add.zone(bed.x * TILE_SIZE, bed.y * TILE_SIZE, bed.width * TILE_SIZE, bed.height * TILE_SIZE).setOrigin(0);
      this.physics.add.existing(zone, true);
      this.legends.set(asleep.speciesId, { image, zone, collider: this.physics.add.collider(this.player, zone, () => this.onBumpLegendary(asleep.speciesId)) });
    }
    // Once they've joined the player, the researcher isn't at the hollow.
    if (this.story.chapter >= 7 || hasCompanion(this.story)) {
      this.researcher?.destroy();
      this.researcher = null;
      return false;
    }
    // With the gang gone they're beside the Legendary, or on their way to it (walkResearcher).
    const asleep = legendsAsleep(this.story).find((l) => l.speciesId === legend.speciesId);
    const lookout = asleep && legendGuardsLeft(this.story, asleep).length === 0 ? guardSpots(legend.hollow)[0] : legend.hollow.lookout;
    if (this.researcher) return false;
    const made = researcherOf(this.story);
    if (!made) {
      const here = this.playerTile();
      if (Math.max(Math.abs(here.x - lookout.x), Math.abs(here.y - lookout.y)) > RESEARCHER_SEEN_TILES) return false;
      this.openPersonMenu(RESEARCHER_MENU_TITLE, (character) => {
        this.story = withResearcher(this.story, character);
      });
      return true;
    }
    redrawCharacterTextures(this, RESEARCHER_ID, made.look);
    this.researcher = new NpcSprite(this, {
      id: RESEARCHER_ID,
      name: made.name,
      occupation: RESEARCHER_JOB,
      home: lookout,
      facing: 'down',
      appearance: made.look,
      dialogue: { firstMeeting: [], returning: [] },
    });
    this.physics.add.collider(this.player, this.researcher);
    return false;
  }

  /** Granny Poppy's delivery van, which Tempestrix stole for its nest. Only a picture. */
  private drawStolenVan(x: number, y: number): void {
    const g = this.add.graphics({ x, y }).setDepth(y + 14);
    g.fillStyle(0xf4f4f4).fillRect(1, 2, 19, 10).fillRect(20, 6, 8, 6); // body and bonnet
    g.fillStyle(0xe58fb0).fillRect(1, 8, 27, 2); // pink stripe
    g.fillStyle(0x9fd3ea).fillRect(20, 3, 5, 4); // windscreen
    g.fillStyle(0xf2994a).fillCircle(9, 5, 2.5); // an orange on the side
    g.fillStyle(0x222222).fillCircle(7, 12, 2.5).fillCircle(22, 12, 2.5); // wheels
    g.fillStyle(0x6b4a2f).fillRect(3, 0, 10, 1).fillRect(9, 1, 8, 1); // twigs on the roof
  }

  /** The researcher speaks up as the player comes near: to meet them, and later to patch up hurt creatures. */
  private watchForResearcher(): void {
    if (!this.researcher) return;
    const here = this.playerTile();
    const { tile } = this.researcher;
    const away = Math.max(Math.abs(tile.x - here.x), Math.abs(tile.y - here.y));
    if (away > TRAINER_FORGET_TILES) this.researcherJustSpoke = false;
    if (away > TRAINER_SIGHT_TILES || this.researcherJustSpoke || this.conversation || this.inBattle || this.storyStaging.isPlaying) return;
    if (!hasMetResearcher(this.story) || partyNeedsHealing(this.playerState)) this.talkToResearcher();
  }

  /** What the researcher says: the first meeting (ending in a question), then whatever fits. They always heal the player's creatures. */
  private talkToResearcher(): void {
    if (!hasMetResearcher(this.story)) {
      this.researcherSays(meetingLines(this.story, this.character.name), ANSWERS.map(({ id, label }) => ({ id: `meet:${id}`, label })));
      return;
    }
    const legend = this.firstLegendAsleep();
    if (legend && !partyNeedsHealing(this.playerState) && !isCheckedUp(this.story, legend)) {
      if (legendGuardsLeft(this.story, legend).length === 0) this.checkUp(legend);
      else this.researcherSays([gangStillThereLine(this.story, legend, this.character)]);
      return;
    }
    this.researcherSays([isFirstCaught(this.story) ? AFTERWARDS : partyNeedsHealing(this.playerState) ? PATCH_UP : WAITING]);
  }

  // --- the gangs who guard the Legendaries (story/legendGuards.ts) ---

  /** Chapter 6's Legendary, while it's still asleep in its hollow. */
  private firstLegendAsleep(): Legend | undefined {
    return this.story.chapter === 6 ? legendsAsleep(this.story)[0] : undefined;
  }

  /** Puts out the guards round a Legendary who haven't been beaten. They get stronger as the player catches others. */
  private placeLegendGuards(legend: Legend): void {
    for (const trainer of legendGuardsLeft(this.story, legend)) {
      const met = this.trainers.find((t) => t.trainer.id === trainer.id);
      if (met) {
        met.trainer = trainer;
        continue;
      }
      ensureCharacterTextures(this, trainer.id, trainer.appearance);
      const sprite = new NpcSprite(this, {
        id: trainer.id,
        name: trainer.name,
        occupation: trainer.occupation,
        home: guardSpots(legend.hollow)[legendGangOf(legend).guards.findIndex((g) => g.id === trainer.id)],
        facing: 'down',
        appearance: trainer.appearance,
        dialogue: { firstMeeting: trainer.challenge, returning: [] },
      });
      this.trainers.push({ trainer, sprite });
    }
  }

  /** The guard of this Legendary to fight next; null once they're all beaten, or before the researcher has had their say. */
  private nextLegendGuard(legend: Legend): { trainer: RoadTrainer; sprite: NpcSprite } | null {
    const ready = this.story.chapter >= 7 ? sightingLines(this.story, legend, this.character) === null : hasMetResearcher(this.story);
    const [next] = legendGuardsLeft(this.story, legend);
    return (ready && next && this.trainers.find((t) => t.trainer.id === next.id)) || null;
  }

  /** Whether a trainer may challenge the player now: a Legendary's guards wait their turn. */
  private mayChallenge(id: string): boolean {
    if (isRanchHand(id)) return nextRanchHand(this.story)?.id === id;
    return !isLegendGuard(id) || legendsAsleep(this.story).some((l) => this.nextLegendGuard(l)?.trainer.id === id);
  }

  /** The goal at the Legendary the player is dealing with: Chapter 6's once they've met the researcher, then whichever they're beside. */
  private legendGuardGoal(): Objective | null {
    const here = this.playerTile();
    const legend =
      this.story.chapter === 6
        ? hasMetResearcher(this.story) ? this.firstLegendAsleep() : undefined
        : legendsAsleep(this.story).find((l) => sightingLines(this.story, l, this.character) === null && Math.max(Math.abs(l.hollow.bed.x + 1 - here.x), Math.abs(l.hollow.bed.y - here.y)) <= LEGEND_GOAL_TILES);
    return legend ? legendGuardObjective(this.story, legend, this.character) : null;
  }

  /** After a fight with a guard: beaten, they leave for good, everyone is healed, and the next steps up. Losing costs nothing. */
  private endLegendGuardFight(trainer: RoadTrainer, won: boolean): void {
    const name = researcherOf(this.story)?.name ?? 'The researcher';
    const met = this.trainers.find((t) => t.trainer.id === trainer.id);
    if (!won || !met) {
      const heal = this.companion ? `${name} heals your creatures.` : `Go to ${name}, who will heal your creatures.`;
      // (This says how to heal: the usual notice for a knocked-out party would cover it.)
      this.partyWasDown = true;
      this.ui.showNotice(`${trainer.name} sees you off. ${heal} Talk to ${trainer.name} for another go: anyone you've beaten stays beaten.`, 10000);
      return;
    }
    this.story = beatLegendGuard(this.story, trainer.id);
    this.playerState = healParty(this.playerState);
    this.storyCheckedAt = -Infinity;
    this.conversation = {
      kind: 'talk',
      npc: met.sprite,
      speaker: trainer.name,
      subtitle: trainer.occupation,
      dialogue: new Conversation([...trainer.beaten, `(${name} healed your creatures.)`]),
      heals: false,
      then: 'trainer-leaves',
      trainerId: trainer.id,
    };
    this.showCurrentLine();
  }

  /** With the gang gone, Chapter 6's researcher walks in to the Legendary, and checks it over. */
  private walkResearcher(deltaMs: number): void {
    const legend = this.firstLegendAsleep();
    const sprite = this.researcher;
    if (!legend || !sprite || this.conversation || this.inBattle || !hasMetResearcher(this.story) || isCheckedUp(this.story, legend) || legendGuardsLeft(this.story, legend).length > 0) return;
    const spot = guardSpots(legend.hollow)[0];
    if (sprite.tile.x !== spot.x || sprite.tile.y !== spot.y) {
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      if (!sprite.isWalking) {
        const path = findPath(this.grid, sprite.tile, spot);
        if (path) sprite.walk(path);
        // (The path is one tile wide: they squeeze past the player.)
        body.enable = false;
      }
      sprite.stepAlong(deltaMs * 2, () => false);
      if (sprite.isWalking) return;
      body.enable = true;
    }
    this.checkUp(legend);
  }

  /** The researcher checks the Legendary's health, and says how to win it over. After this it can be battled. */
  private checkUp(legend: Legend): void {
    const lines = checkUpLines(this.story, legend, this.character);
    this.story = checkedUp(this.story, legend);
    this.storyCheckedAt = -Infinity;
    this.researcherSays(lines);
    this.saveNow();
  }

  private researcherSays(lines: readonly string[], choices: ChoiceOption[] = []): void {
    const npc = this.companion ?? this.researcher;
    if (!npc) return;
    this.researcherJustSpoke = true;
    npc.face(directionToward(npc.feetCenter, this.player.feetCenter));
    this.conversation = {
      kind: choices.length > 0 ? 'story-choice' : 'talk',
      npc,
      speaker: npc.definition.name,
      subtitle: npc.definition.occupation,
      dialogue: new Conversation(lines.map((line) => chapter6Line(line, this.story, this.character.name)), choices),
      heals: choices.length === 0,
    };
    this.player.move(null);
    this.directionInput.clear();
    this.ui.setPrompt(null);
    this.showCurrentLine();
  }

  /** The player answered the researcher: they're friends now, and the researcher explains about the gang. */
  private onResearcherAnswer(answerId: string): void {
    const answer = ANSWERS.find((a) => a.id === answerId);
    if (!answer) return;
    this.story = metResearcher(this.story, answer.id);
    this.storyCheckedAt = -Infinity;
    const legend = this.firstLegendAsleep();
    this.researcherSays([answer.reply, ...(legend ? gangInTheWayLines(this.story, legend, this.character) : [])]);
    this.saveNow();
  }

  /** Walking into the Legendary wakes it: a battle, won over only with the special food. */
  private onBumpLegendary(speciesId: string): void {
    const legend = legendsAsleep(this.story).find((l) => l.speciesId === speciesId);
    if (!legend || this.inBattle || this.conversation || this.game.loop.time < this.encounterCooldownUntil || this.directionInput.current === null) return;
    if (!hasMetResearcher(this.story)) {
      this.talkToResearcher();
      return;
    }
    // Its guards come first, then the researcher's check-up.
    if (legendGuardsLeft(this.story, legend).length > 0) {
      const guard = this.nextLegendGuard(legend);
      if (guard) this.challenge(guard.trainer, guard.sprite);
      return;
    }
    if (!isCheckedUp(this.story, legend)) {
      this.checkUp(legend);
      return;
    }
    const index = fighterIndex(this.playerState);
    if (index < 0) {
      this.warn(`${legend.name} opens one eye, sees the state of your creatures, and goes back to sleep. Go and see ${researcherOf(this.story)?.name ?? 'the researcher'}.`);
      return;
    }
    this.inBattle = true;
    this.directionInput.clear();
    this.player.move(null);
    this.ui.setPrompt(null);
    const opponent = legendaryCreature(legend.speciesId, legend.level);
    const data: BattleSceneData = {
      player: this.playerState.party[index],
      party: this.playerState.party,
      wild: opponent,
      canRecruit: true,
      specialFood: true,
      ally: companionAlly(this.story, true),
      foods: {},
      bag: this.world.people[PLAYER_ID].items,
      onEnd: (state, _foodsUsed, itemsUsed) => this.endLegendaryBattle(state, opponent.health, itemsUsed),
    };
    this.scene.pause();
    this.scene.launch('BattleScene', data);
  }

  /** After a battle with the Legendary: caught, it's the player's and there's no other. Otherwise it goes back to sleep. */
  private endLegendaryBattle(state: BattleState, healthAtStart: number, itemsUsed: readonly ItemId[]): void {
    for (const item of itemsUsed) this.world = usedItem(this.world, item);
    this.playerState = { ...this.playerState, party: [...state.party] };
    this.learnFromBattle(state.active, state, healthAtStart - state.wild.health);
    const name = getSpecies(state.wild.speciesId).name;
    const caught = state.outcome === 'recruited';
    if (caught) {
      const kept = keepLegendary(this.world, state.wild);
      this.world = kept.world;
      this.story = caughtLegend(this.story, state.wild.speciesId);
      const drawn = this.legends.get(state.wild.speciesId);
      drawn?.collider.destroy();
      drawn?.zone.destroy();
      drawn?.image.destroy();
      this.legends.delete(state.wild.speciesId);
      this.objective = null;
      this.ui.setObjective(null);
      // Told once the researcher has finished, or their words would cover it.
      this.noticeAfterTalk =
        `${name} is yours, and there is no other in the world.${kept.carried ? '' : ' Your party is full, so it is waiting at the kennel (press C).'} ${
          allFourCaught(this.story)
            ? 'All four Legendaries are yours! Next: the Colosseum tournament.'
            : this.story.chapter >= 7
              ? `${legendsAsleep(this.story).length} more to find.`
              : `Next: ${rivalName(this.story)} is waiting at the Colosseum.`
        }`;
    } else if (state.outcome === 'won') {
      this.ui.showNotice(`${name} yawns, lies back down and is asleep again at once. Knocked out, it can't eat! Next time, stop once it's lost a quarter of its health, and offer the special food.`, 7000);
    } else if (state.outcome === 'lost') {
      this.ui.showNotice(`${name} rolls over and goes back to sleep. ${researcherOf(this.story)?.name ?? 'The researcher'} can patch your creatures up.`, 7000);
    }
    this.directionInput.clear();
    this.encounterCooldownUntil = this.game.loop.time + ENCOUNTER_COOLDOWN_MS;
    this.inBattle = false;
    this.researcherJustSpoke = false;
    this.storyCheckedAt = -Infinity;
    this.scene.resume();
    // (In Chapter 7 the two of them talk after each catch: see watchForLegends.)
    if (caught && this.story.chapter < 7) this.researcherSays(CAUGHT);
    this.saveNow();
  }

  // --- Chapter 7: the researcher at the player's side (story/partnership.ts) ---

  /** Puts the researcher walking with the player on this tile, drawing them if they aren't yet (the same sprite is kept: they may be mid-sentence). */
  private placeCompanion(at: { x: number; y: number }): void {
    const made = researcherOf(this.story);
    if (!made) return;
    ensureCharacterTextures(this, RESEARCHER_ID, made.look);
    this.companion?.halt();
    this.companion?.body?.reset((at.x + 0.5) * TILE_SIZE, (at.y + 0.5) * TILE_SIZE);
    this.companion?.setDepth(this.companion.y);
    this.companion ??= new NpcSprite(this, {
      id: RESEARCHER_ID,
      name: made.name,
      occupation: RESEARCHER_JOB,
      home: at,
      facing: 'down',
      appearance: made.look,
      dialogue: { firstMeeting: [], returning: [] },
    });
    this.companionTrail = [...(findPath(this.grid, at, this.playerTile()) ?? [this.playerTile()])];
  }

  /** Whether the researcher isn't walking with the player just now: they have a part in a scene, or they're in the Colosseum's stands. */
  private get isResearcherAway(): boolean {
    return this.storyCastSprites.some(({ definition: { id } }) => id === RESEARCHER_ID || (id === ANNOUNCER.id && this.story.chapter === 7));
  }

  /** After a scene, the researcher falls in beside the player instead of leaving with the others. */
  private researcherJoins(): void {
    const at = this.takeResearcherOut();
    if (at) this.placeCompanion(at);
  }

  /** Takes the researcher out of a scene's cast. Returns where they stood. */
  private takeResearcherOut(): { x: number; y: number } | null {
    const sprite = this.storyCastSprites.find((s) => s.definition.id === RESEARCHER_ID);
    if (!sprite) return null;
    const at = sprite.tile;
    this.storyCastSprites = this.storyCastSprites.filter((s) => s !== sprite);
    sprite.destroy();
    return at;
  }

  /** The researcher follows in the player's footsteps, a tile behind. Left far behind (a cave, a door), they catch up at once. */
  private walkCompanion(deltaMs: number): void {
    if (!hasCompanion(this.story) || this.isResearcherAway) {
      this.companion?.destroy();
      this.companion = null;
      return;
    }
    const here = this.playerTile();
    if (!this.companion) this.placeCompanion(this.walkFrom(here, 1));
    const sprite = this.companion;
    if (!sprite) return;
    const last = this.companionTrail[this.companionTrail.length - 1] ?? sprite.tile;
    if (Math.max(Math.abs(last.x - here.x), Math.abs(last.y - here.y)) > 2) {
      this.placeCompanion(this.walkFrom(here, 1));
      return;
    }
    if (last.x !== here.x || last.y !== here.y) this.companionTrail.push(here);
    // The last tile of the trail is the player's own: stop short of it.
    if (!sprite.isWalking && this.companionTrail.length > 1) sprite.walk([this.companionTrail.shift()!]);
    // At the player's pace, and faster when they've fallen behind.
    const pace = (Player.SPEED / NpcSprite.SPEED) * (this.companionTrail.length > 2 ? 1.4 : 1.05);
    sprite.stepAlong(deltaMs * pace, () => false);
  }

  /** Whenever any of the player's creatures are hurt, outside a battle, the researcher heals them all. */
  private companionHeals(): void {
    if (!this.companion || this.inBattle || this.conversation || this.storyStaging.isPlaying || !partyNeedsHealing(this.playerState)) return;
    const fallen = this.playerState.party.find(isKnockedOut);
    this.playerState = healParty(this.playerState);
    new SpeechBubble(this, this.companion, fallen ? PATCHED_UP.fallen.replace('{creature}', getSpecies(fallen.speciesId).name) : PATCHED_UP.hurt, 2500);
  }

  /** The researcher's word on first seeing a Legendary, and the talk the two of them have after catching one. */
  private watchForLegends(): void {
    if (!this.companion || this.conversation || this.inBattle || this.storyStaging.isPlaying) return;
    const due = talkDue(this.story, this.character);
    if (due) {
      this.researcherSays(due.talk.lines, due.talk.answers.map(({ id, label }) => ({ id: `talk:${id}`, label })));
      return;
    }
    const here = this.playerTile();
    const near = ({ hollow: { bed } }: Legend) => Math.max(Math.abs(bed.x + 1 - here.x), Math.abs(bed.y - here.y)) <= LEGEND_SEEN_TILES;
    const beside = legendsAsleep(this.story).filter(near);
    const seen = beside.find((l) => sightingLines(this.story, l, this.character));
    if (!seen) {
      // Its gang beaten, the researcher can get close.
      const free = beside.find((l) => legendGuardsLeft(this.story, l).length === 0 && !isCheckedUp(this.story, l));
      if (free) this.checkUp(free);
      return;
    }
    const lines = sightingLines(this.story, seen, this.character)!;
    this.story = sighted(this.story, seen);
    this.researcherSays(legendGuardsLeft(this.story, seen).length > 0 ? [...lines, gangSightedLine(this.story, seen, this.character)] : lines);
  }

  /** The player answered the researcher after a catch. */
  private onTalkAnswer(answerId: string): void {
    const due = talkDue(this.story, this.character);
    const answer = due?.talk.answers.find((a) => a.id === answerId);
    if (!due || !answer) return;
    this.story = answeredTalk(this.story, due.index, answer.id);
    this.researcherSays([answer.reply]);
    this.saveNow();
  }

  // --- Chapter 6: the rival at the Colosseum (story/colosseum.ts) ---

  /** Draws the researcher here, away from their reserve, for a scene. */
  private showResearcherInTown(at: { x: number; y: number }): void {
    const made = researcherOf(this.story);
    if (this.storyCastSprites.some((s) => s.definition.id === RESEARCHER_ID)) return;
    const look = made?.look ?? DEFAULT_PLAYER.look;
    // (Not redrawn: the one standing in the reserve is using the same pictures.)
    ensureCharacterTextures(this, RESEARCHER_ID, look);
    this.storyCastSprites.push(
      new NpcSprite(this, {
        id: RESEARCHER_ID,
        name: made?.name ?? 'The researcher',
        occupation: RESEARCHER_JOB,
        home: at,
        facing: 'down',
        appearance: look,
        dialogue: { firstMeeting: [], returning: [] },
      }),
    );
  }

  /** What follows a Colosseum scene: the fight, the rival strutting off, or the researcher healing everyone. */
  private afterColosseumScene(scene: StagedScene): void {
    const door = buildingById(scene.buildingId).door;
    if (startsColosseumFight(scene)) this.startColosseumFight();
    else if (scene.beatId === COLOSSEUM_BEATS.brag) this.sendRivalOff(door);
    else if (scene.beatId === COLOSSEUM_BEATS.comfort) {
      this.playerState = healParty(this.playerState);
      this.sendStoryCastOff(door);
      this.ui.showNotice(`Your creatures are healed. Next: find Poppy's Juice Bar, and whoever sold ${rivalName(this.story)} the juice.`, 9000);
    }
  }

  /** The fight, with everyone healed first by the Colosseum's vet: lost however it's played (see colosseum.ts). */
  private startColosseumFight(): void {
    this.playerState = healParty(this.playerState);
    const { party } = this.playerState;
    if (party.length === 0) return;
    const foes = rivalTeam(party);
    this.inBattle = true;
    this.directionInput.clear();
    this.player.move(null);
    this.ui.setPrompt(null);
    const data: BattleSceneData = {
      player: party[0],
      party,
      wild: foes[0],
      foes,
      trainer: true,
      ownerName: rivalName(this.story),
      canRecruit: false,
      foods: {},
      // (Healing only: this fight is for losing, and nothing from a pit's counter gets past the door.)
      bag: Object.fromEntries(HEAL_IDS.map((h) => [h, countOf(this.world.people[PLAYER_ID].items, h)])),
      arena: 'The Colosseum',
      sureHits: true,
      juice: { foe: foes.length - 1, levelBefore: honestLevel(party), lines: juicingLines(this.story, this.character) },
      onEnd: (state, _foods, itemsUsed) => this.endColosseumFight(state, itemsUsed),
    };
    this.scene.pause();
    this.scene.launch('BattleScene', data);
  }

  /** After the fight: lost, and the rival has plenty to say. Backed down, and they wait for the player to come back. */
  private endColosseumFight(state: BattleState, itemsUsed: readonly ItemId[]): void {
    for (const item of itemsUsed) this.world = usedItem(this.world, item);
    this.playerState = { ...this.playerState, party: [...state.party] };
    if (state.outcome === 'fled') {
      this.colosseumBackedDown = true;
      if (COLOSSEUM) this.sendRivalOff(COLOSSEUM.door);
      this.ui.showNotice('The crowd boos you all the way out. Walk away and come back when you are ready to try again.', 7000);
    } else this.story = lostAtColosseum(this.story);
    this.directionInput.clear();
    this.inBattle = false;
    this.storyCheckedAt = -Infinity;
    this.scene.resume();
    this.saveNow();
  }

  // --- Chapter 6's end: the gang that sold the juice (story/juiceGang.ts) ---

  /** What follows a juice bar scene: the fights, or, with Granny Poppy's secret told, what happens to her. */
  private afterJuiceScene(scene: StagedScene): void {
    if (startsSqueezeFight(scene)) {
      this.playerState = healParty(this.playerState);
      this.startSqueezeFight();
      return;
    }
    // The researcher stays: from here on they walk with the player.
    this.researcherJoins();
    this.askAboutGranny();
  }

  /** The next of the Squeeze steps up: a battle once their lines are read (the researcher has healed everyone). */
  private startSqueezeFight(): void {
    const fighter = nextSqueezer(this.story);
    const sprite = fighter && this.storyCastSprites.find((g) => g.definition.id === fighter.id);
    if (!fighter || !sprite) return;
    sprite.face(directionToward(sprite.feetCenter, this.player.feetCenter));
    this.conversation = {
      kind: 'talk',
      npc: sprite,
      speaker: fighter.name,
      subtitle: fighter.occupation,
      dialogue: new Conversation(fighter.challenge),
      heals: false,
      then: 'trainer-battle',
      trainerId: fighter.id,
    };
    this.player.move(null);
    this.ui.setPrompt(null);
    this.showCurrentLine();
  }

  /** After a fight with one of the Squeeze: win or lose, the researcher heals everyone. Beaten, they stay beaten, and the next steps up. */
  private endSqueezeFight(fighter: RoadTrainer, won: boolean): void {
    this.playerState = healParty(this.playerState);
    if (won) this.story = beatSqueezer(this.story, fighter.id);
    else this.lostToSqueeze = true;
    const more = won && nextSqueezer(this.story) !== null;
    this.player.move(null);
    // (After the boss, her secret follows by itself: the player is at the door.)
    this.storyCheckedAt = -Infinity;
    if (!won) return this.squeezeHealing(false);
    this.conversation = {
      kind: 'talk',
      npc: this.storyCastSprites.find((g) => g.definition.id === fighter.id) ?? null,
      speaker: fighter.name,
      subtitle: fighter.occupation,
      dialogue: new Conversation(fighter.beaten),
      heals: false,
      ...(more ? { then: 'squeeze-healing' as const } : {}),
    };
    this.showCurrentLine();
  }

  /** The researcher's word as they heal everyone: after a win, the next of the gang then steps up. */
  private squeezeHealing(won: boolean): void {
    this.conversation = {
      kind: 'talk',
      npc: this.storyCastSprites.find((g) => g.definition.id === RESEARCHER_ID) ?? null,
      speaker: researcherOf(this.story)?.name ?? 'The researcher',
      subtitle: RESEARCHER_JOB,
      dialogue: new Conversation([healingLine(this.story, this.character, won)]),
      heals: false,
      ...(won ? { then: 'squeeze-fight' as const } : {}),
    };
    this.showCurrentLine();
  }

  // --- the ranch (story/ranch.ts) ---

  private askAboutGranny(): void {
    this.openMenu('story-choice', JUICE_GANG[JUICE_GANG.length - 1].name, Ranch.GRANNY_ASKS, [
      { id: 'granny:spared', label: Ranch.GRANNY_LABELS.spared },
      { id: 'granny:finished', label: Ranch.GRANNY_LABELS.finished },
    ]);
  }

  private onGrannyChoice(fate: GrannyFate): void {
    this.story = decideGranny(this.story, fate);
    const granny = this.storyCastSprites.find((s) => s.definition.id === GRANNY_ID) ?? null;
    const spared = fate === 'spared';
    if (granny && !spared) {
      this.cameras.main.shake(250, 0.006);
      this.storyCastSprites = this.storyCastSprites.filter((s) => s !== granny);
      this.tweens.add({ targets: granny, alpha: 0, duration: 700, onComplete: () => granny.destroy() });
    }
    this.placeHallGuards();
    this.ranch.refresh();
    this.noticeAfterTalk = 'Granny Poppy\'s van is parked by the juice bar. It knows the way to the ranch.';
    this.conversation = {
      kind: 'talk',
      npc: spared ? granny : null,
      speaker: spared ? JUICE_GANG[JUICE_GANG.length - 1].name : '',
      subtitle: '',
      dialogue: new Conversation([...Ranch.GRANNY_AFTER[fate]]),
      heals: false,
      then: 'granny-goes',
    };
    this.storyCheckedAt = -Infinity;
    this.showCurrentLine();
  }

  /** The Squeeze pack up, with or without her. */
  private grannyGoes(): void {
    const bar = juiceBar(this.world, this.story);
    this.sendStoryCastOff(bar ? buildingById(bar).door : this.playerTile());
  }

  /** Where the juice van stands: a few steps along the road from the juice bar's door. */
  private juiceVanTile(): { x: number; y: number } | null {
    const bar = juiceBar(this.world, this.story);
    if (!bar) return null;
    const { door } = buildingById(bar);
    // (In front of the shop, whichever way its door faces.)
    const front = SOLID_TILES.includes(this.grid[door.y + 1]?.[door.x] ?? TILE.TREE) ? -1 : 1;
    const spots = [4, -4, 5, -5, 3, -3].map((dx) => ({ x: door.x + dx, y: door.y + front }));
    return spots.find(({ x, y }) => [0, 1].every((dx) => !SOLID_TILES.includes(this.grid[y]?.[x + dx] ?? TILE.TREE))) ?? this.walkFrom(door, 4);
  }

  /** The museum's door, the juice van's two stops, or something to look at on the ranch, when the player is at one. */
  private ranchDoor(within: (tile: { x: number; y: number }, reach: number) => boolean): { prompt: string; go: () => void } | null {
    const state = ranchState(this.story);
    if (within(MUSEUM_DOOR, 1)) {
      if (isRanchOpen(this.story)) return { prompt: Ranch.ENTER_PROMPT, go: () => (hatchAsks(this.story) ? this.askAtHatch() : this.enterRanch()) };
      return { prompt: Ranch.SIGN_PROMPT, go: () => this.ui.showNotice(state === 'sealed' ? Ranch.SIGN_SEALED : Ranch.SIGN, 7000) };
    }
    if (isRanchOpen(this.story)) {
      const van = this.juiceVanTile();
      if (van && within(van, 1)) return { prompt: Ranch.VAN_THERE, go: () => this.travel(Ranch.VAN_LINES.there, () => this.movePlayerTo({ x: MUSEUM_PARKING.x, y: MUSEUM_PARKING.y + 1 }), () => this.ui.showNotice('The path to the museum is just here, through the trees to the west.', 6000)) };
      if (van && within(MUSEUM_PARKING, 1)) return { prompt: Ranch.VAN_BACK, go: () => this.travel(Ranch.VAN_LINES.back, () => this.movePlayerTo({ x: van.x, y: van.y + 1 }), () => undefined) };
    }
    if (!isInRanch(this.playerTile()) || (state !== 'raid' && state !== 'open')) return null;
    if (state === 'open') return { prompt: Ranch.FLATTEN_PROMPT, go: () => this.askToFlatten() };
    if (papersWait(this.story) && within(RANCH_DESK, 2)) return { prompt: Ranch.PAPERS_PROMPT, go: () => this.readThePapers() };
    const look = Ranch.LOOKS.find(({ at }) => within(onRanch(...at), 1));
    if (look) return { prompt: look.prompt, go: () => this.ui.showNotice(look.says, 6000) };
    if (within(RANCH_RINGS, 2)) return { prompt: Ranch.RINGS_PROMPT, go: () => this.ui.showNotice(Ranch.RINGS, 8000) };
    if (RANCH_TANKS.some((tank) => within({ x: tank.x, y: tank.y + 1 }, 1))) return { prompt: Ranch.TANK_PROMPT, go: () => this.ui.showNotice(machinesRun(this.story) ? Ranch.TANK : Ranch.TANK_EMPTY, 7000) };
    return null;
  }

  /** A question with the player's answers to pick from (`mask:` ids). */
  private askMasked(speaker: string, subtitle: string, lines: readonly string[], choices: readonly ChoiceOption[]): void {
    this.player.move(null);
    this.ui.setPrompt(null);
    this.conversation = { kind: 'story-choice', npc: null, speaker, subtitle, dialogue: new Conversation([...lines], [...choices]), heals: false };
    this.showCurrentLine();
  }

  /** The museum's door has a hatch in it, and somebody behind that who wants a password. */
  private askAtHatch(): void {
    this.askMasked(Ranch.HATCH, '', Ranch.HATCH_ASKS, Ranch.HATCH_CHOICES);
  }

  /** Any password will do at the door, and none will do at the house. */
  private onMaskedAnswer(id: string): void {
    const atHouse = id.startsWith('house-');
    this.story = atHouse ? unmask(this.story) : saidPassword(this.story);
    const lines = atHouse ? Ranch.NO_PASSWORD : [Ranch.HATCH_ANSWERS[id], Ranch.HATCH_DRESSED.replace('{researcher}', researcherOf(this.story)?.name ?? 'the researcher')];
    this.conversation = { kind: 'talk', npc: null, speaker: atHouse ? Ranch.MASTER.name : Ranch.HATCH, subtitle: atHouse ? Ranch.MASTER.occupation : '', dialogue: new Conversation([...lines]), heals: false, ...(atHouse ? {} : { then: 'ranch-door' as const }) };
    if (atHouse) this.time.delayedCall(2500, () => this.lookUp(0));
    this.storyCheckedAt = -Infinity;
    this.showCurrentLine();
  }

  /** The player and the researcher wear a cloak and mask on the ranch, until the great hall has them off. Only the look: what they really wear is never changed. */
  private dressForTheRanch(): void {
    const masked = isMasked(this.story) && isInRanch(this.playerTile());
    if (masked === this.dressedUp) return;
    this.dressedUp = masked;
    const wear = (look: CharacterAppearance) => (masked ? { ...look, ...Ranch.DISGUISE } : look);
    redrawCharacterTextures(this, PLAYER_ID, wear(this.character.look));
    this.player.face(this.player.facing);
    const made = researcherOf(this.story);
    if (!made || !this.companion) return;
    redrawCharacterTextures(this, RESEARCHER_ID, wear(made.look));
    this.companion.refreshLook();
  }

  /** The player walks into the great hall: the chanting stops, and every mask turns round. */
  private watchTheHall(): void {
    if (!isInHall(this.playerTile()) || !hallStares(this.story) || this.conversation || this.inBattle || this.riding) return;
    SpeechBubble.clearAll(this);
    this.directionInput.clear();
    this.ranch.stare(this.player);
    this.lookUp(HALL_LOOK_UP_TILES);
    this.askMasked(Ranch.MASTER.name, Ranch.MASTER.occupation, Ranch.SILENCE, Ranch.HOUSE_CHOICES);
  }

  private enterRanch(): void {
    this.movePlayerTo(RANCH_ENTRANCE);
    this.player.face('up');
    this.ranch.refresh();
    const state = ranchState(this.story);
    const looksLike = state === 'open' ? Ranch.INSIDE.open : state === 'flat' ? Ranch.INSIDE.flat : Ranch.INSIDE.raid;
    this.ui.showNotice(looksLike, 7000);
    if (state !== 'raid' || this.saidAtRanch || handsOnRanch(this.story).length < Ranch.RANCH_HANDS.length) return;
    this.saidAtRanch = true;
    this.time.delayedCall(700, () => {
      if (!this.companion || this.conversation || this.inBattle) return;
      // (Their words cover the notice: it comes back after them.)
      this.noticeAfterTalk = looksLike;
      this.researcherSays(Ranch.ON_THE_WAY_IN);
    });
  }

  /** Stepping on the back door's mat goes back out past the sign. */
  private leaveRanch(): void {
    const here = this.playerTile();
    if (here.x !== RANCH_EXIT.x || here.y !== RANCH_EXIT.y) return;
    this.movePlayerTo({ x: MUSEUM_DOOR.x, y: MUSEUM_DOOR.y + 1 });
    this.player.face('down');
    this.ui.showNotice(Ranch.OUTSIDE, 2500);
  }

  private readThePapers(): void {
    this.player.move(null);
    this.ui.setPrompt(null);
    this.conversation = { kind: 'talk', npc: null, speaker: Ranch.PAPERS_SPEAKER, subtitle: '', dialogue: new Conversation(papersLines(this.story, this.character)), heals: false };
    this.story = readPapers(this.story);
    this.storyCheckedAt = -Infinity;
    this.showCurrentLine();
  }

  /** The player's strongest against Gerald: over in a turn or two, however it's played (see ranch.ts). */
  private startSuitsFight(): void {
    this.playerState = healParty(this.playerState);
    const fight = suitsFight(this.playerState.party);
    if (!fight) return;
    this.inBattle = true;
    this.directionInput.clear();
    this.player.move(null);
    this.ui.setPrompt(null);
    const data: BattleSceneData = {
      player: fight.mine,
      party: [fight.mine],
      wild: fight.gerald,
      foes: [fight.gerald],
      trainer: true,
      ownerName: CREW[0].name,
      canRecruit: false,
      noRetreat: true,
      foods: {},
      sureHits: true,
      juice: { foe: 0, levelBefore: Ranch.GERALD.levelBefore, lines: [...Ranch.GERALD_JUICED] },
      onEnd: () => {
        // (Healed on the spot: nothing is taken but the player's pride.)
        this.playerState = healParty(this.playerState);
        this.story = lostToSuits(this.story);
        this.directionInput.clear();
        this.inBattle = false;
        this.storyCheckedAt = -Infinity;
        this.scene.resume();
        this.saveNow();
      },
    };
    this.scene.pause();
    this.scene.launch('BattleScene', data);
  }

  /** What the suits keep: a creature gets up and walks off with one of them, or the buildings are signed away. Then the drive home. */
  private payToLeave(): void {
    const paid = payRanchPrice(this.world, this.story);
    this.world = paid.world;
    this.story = paid.story;
    if (paid.price.kind !== 'creature') return this.drivenHome(paid.buildings > 0 ? Ranch.ABOUT_THE_BUILDINGS : null);
    const { creature } = paid.price;
    const name = getSpecies(creature.speciesId).name;
    this.riding = true;
    this.player.move(null);
    this.ui.setPrompt(null);
    this.ui.showNotice(Ranch.WALKS_OFF.replace('{creature}', name), 5000);
    const pet = this.add.image(this.player.x, this.player.y, creatureTextureKey(creature.speciesId)).setDepth(this.player.y + TILE_SIZE);
    const smith = this.storyCastSprites.find((s) => s.definition.id === CREW[0].id);
    const follow = () => {
      if (!smith) return;
      const [dx, dy] = [smith.x - pet.x, smith.y - pet.y];
      const far = Math.hypot(dx, dy);
      if (far <= TILE_SIZE) return;
      const step = Math.min(far - TILE_SIZE, WALKS_OFF_STEP);
      pet.setPosition(pet.x + (dx / far) * step, pet.y + (dy / far) * step).setDepth(pet.y + TILE_SIZE);
    };
    const walking = this.time.addEvent({ delay: 16, loop: true, callback: follow });
    this.time.delayedCall(1500, () => {
      const route = smith && findPath(this.grid, smith.tile, RANCH_EXIT);
      if (!smith || !route?.length) return;
      smith.walk(route);
      this.storyCastLeaving = true;
    });
    this.time.delayedCall(4200, () => {
      this.riding = false;
      this.drivenHome(Ranch.ABOUT_THE_TAKEN.replace('{creature}', name), () => {
        walking.remove();
        pet.destroy();
      });
    });
  }

  /** Warned, the player is driven back to the capital, and Chapter 6 is over. `about`: what the researcher says of what was kept. */
  private drivenHome(about: string | null, onArrival: () => void = () => {}): void {
    this.travel(
      Ranch.DRIVEN_HOME,
      () => {
        onArrival();
        for (const sprite of this.storyCastSprites) sprite.destroy();
        this.storyCastSprites = [];
        this.storyCastLeaving = false;
        if (COLOSSEUM) this.movePlayerTo(COLOSSEUM.door);
        this.player.face('down');
        this.ranch.refresh();
      },
      () => {
        this.storyCheckedAt = -Infinity;
        const ends = `That ends Chapter 6. Chapter 7: ${researcherOf(this.story)?.name ?? 'The researcher'} is staying with you. Find the other three Legendaries before the people in suits do!`;
        if (!this.companion) return void this.ui.showNotice(ends, 14000);
        this.noticeAfterTalk = ends;
        this.researcherSays([...(about ? [about] : []), ...Ranch.BACK_IN_TOWN]);
      },
    );
  }

  private askToFlatten(): void {
    this.openMenu('story-choice', 'The ranch', Ranch.FLATTEN_ASKS, flattenChoices(this.playerState.party));
  }

  /** One of the player's creatures brings the whole ranch down round them. */
  private onFlattenChoice(id: string): void {
    const creature = id.startsWith('use:') ? this.playerState.party[Number(id.slice('use:'.length))] : undefined;
    if (!creature || ranchState(this.story) !== 'open') return;
    this.riding = true;
    this.player.move(null);
    this.ui.setPrompt(null);
    this.ui.showNotice(Ranch.FLATTENING.replace('{creature}', getSpecies(creature.speciesId).name), 2600);
    const camera = this.cameras.main;
    const zoom = camera.zoom;
    const middle = { x: (RANCH_MIDDLE.x + 0.5) * TILE_SIZE, y: (RANCH_MIDDLE.y + 0.5) * TILE_SIZE };
    camera.zoomTo(zoom * RANCH_ZOOM, 900, 'Sine.easeInOut');
    this.time.delayedCall(1200, () => {
      const fallen = ranchTiles(true).filter(({ x, y, tile }) => this.grid[y][x] !== tile);
      this.story = flattenRanch(this.story);
      this.grid = withRanch(this.grid, true);
      playPowerEffect(this, flattenLook(creature), { center: middle, radiusTiles: Math.ceil(RANCH_SIZE.height / 2) + 4, destroyed: fallen, showDestroyed: ({ x, y }) => this.ground.putTileAt(this.grid[y][x], x, y) });
      camera.shake(2600, 0.012);
      this.time.delayedCall(900, () => this.ranch.refresh());
    });
    this.time.delayedCall(6200, () => {
      // (Whatever the power's animation didn't get to.)
      for (const { x, y, tile } of ranchTiles(true)) this.ground.putTileAt(tile, x, y);
      camera.zoomTo(zoom, 700, 'Sine.easeInOut');
      this.riding = false;
      this.storyCheckedAt = -Infinity;
      this.ui.showNotice(Ranch.FLATTENED, 11000);
      if (this.companion) new SpeechBubble(this, this.companion, Ranch.FLATTENED_WITH, 5000);
      this.saveNow();
    });
  }

  // --- Chapter 7's end: the tournament and the rival's attack (story/tournament.ts) ---

  /** What follows a tournament scene: a round, the rival's attack, or, with that settled, the end of the chapter. */
  private afterTournamentScene(scene: StagedScene): void {
    const door = buildingById(scene.buildingId).door;
    if (startsRound(scene)) {
      // Off to the stands.
      this.takeResearcherOut();
      this.playerState = healParty(this.playerState);
      this.startTournamentRound();
      return;
    }
    if (startsShowdown(scene)) {
      this.startShowdown();
      return;
    }
    const name = researcherOf(this.story)?.name ?? 'The researcher';
    const stays = hasCompanion(this.story);
    if (stays) this.researcherJoins();
    this.sendRivalOff(door);
    this.sendStoryCastOff(door);
    this.ui.showNotice(
      `That ends Chapter 7. ${stays ? `${name} is staying with you.` : `${name} has left with ${rivalName(this.story)}. The foam finger is yours.`} Chapter 8: everyone is waiting at your victory party!`,
      14000,
    );
  }

  /** The next fighter steps up: a battle once their lines are read (the vet has healed everyone). */
  private startTournamentRound(): void {
    const fighter = nextFighter(this.story);
    if (!fighter || !COLOSSEUM) return;
    // The one just beaten makes way: the next takes their spot.
    const beaten = this.storyCastSprites.filter((s) => isTournamentFighter(s.definition.id) && s.definition.id !== fighter.id);
    const spot = beaten[0]?.tile ?? this.walkFrom(COLOSSEUM.door, 2);
    this.storyCastSprites = this.storyCastSprites.filter((s) => !beaten.includes(s));
    for (const sprite of beaten) sprite.destroy();
    this.showStoryCast([fighter.id], spot);
    const sprite = this.storyCastSprites.find((s) => s.definition.id === fighter.id)!;
    sprite.face(directionToward(sprite.feetCenter, this.player.feetCenter));
    this.tournamentTalk(fighter.id, fighter.challenge, { then: 'trainer-battle', trainerId: fighter.id });
  }

  /** One of the tournament's people has something to say. */
  private tournamentTalk(id: string, lines: string[], next: Partial<Pick<ConversationState, 'then' | 'trainerId'>> = {}): void {
    const { name, occupation } = STORY_CAST.find((c) => c.id === id)!;
    this.conversation = {
      kind: 'talk',
      npc: this.storyCastSprites.find((s) => s.definition.id === id) ?? null,
      speaker: name,
      subtitle: occupation,
      dialogue: new Conversation(lines),
      heals: false,
      ...next,
    };
    this.player.move(null);
    this.ui.setPrompt(null);
    this.showCurrentLine();
  }

  /** After a round: win or lose, the vet heals everyone. Beaten, a fighter stays beaten; after the last, the rival is on their way. */
  private endTournamentRound(fighter: RoadTrainer, won: boolean): void {
    this.playerState = healParty(this.playerState);
    this.storyCheckedAt = -Infinity;
    if (won) {
      this.story = wonRound(this.story, fighter.id);
      this.tournamentTalk(fighter.id, fighter.beaten, nextFighter(this.story) ? { then: 'tournament-healing' } : {});
      return;
    }
    this.lostRound = true;
    this.tournamentTalk(ANNOUNCER.id, [roundLine(this.story, this.character, false)], { then: 'tournament-leaves' });
  }

  /** The rival's attack: everyone healed first, nobody to help, and no giving up. */
  private startShowdown(): void {
    this.playerState = healParty(this.playerState);
    const { party } = this.playerState;
    if (party.length === 0) return;
    const foes = showdownTeam(party);
    const teamHealth = foes.reduce((sum, c) => sum + c.health, 0);
    this.inBattle = true;
    this.directionInput.clear();
    this.player.move(null);
    this.ui.setPrompt(null);
    const data: BattleSceneData = {
      player: party[0],
      party,
      wild: foes[0],
      foes,
      trainer: true,
      ownerName: rivalName(this.story),
      canRecruit: false,
      noRetreat: true,
      foods: {},
      bag: this.world.people[PLAYER_ID].items,
      arena: 'The Colosseum',
      juice: { foe: foes.length - 1, levelBefore: fiveLevel(party), lines: lastCrateLines(this.story, this.character) },
      onEnd: (state, _foods, itemsUsed) => {
        for (const item of itemsUsed) this.world = usedItem(this.world, item);
        this.playerState = { ...this.playerState, party: [...state.party] };
        this.learnFromBattle(state.active, state, teamHealth - state.foes.reduce((sum, c) => sum + Math.max(0, c.health), 0));
        this.playerState = healParty(this.playerState);
        this.story = foughtRival(this.story, state.outcome === 'won');
        this.directionInput.clear();
        this.inBattle = false;
        this.storyCheckedAt = -Infinity;
        this.scene.resume();
        this.saveNow();
      },
    };
    this.scene.pause();
    this.scene.launch('BattleScene', data);
  }

  // --- Chapter 8: the party, the van and the submarine (story/submarine.ts) ---

  /** The road from the Colosseum's door as far as the van. */
  private roadToVan(): { x: number; y: number }[] {
    if (!COLOSSEUM?.townId) return [];
    this.vanRoad ??= (findPath(this.grid, COLOSSEUM.door, gateOf(COLOSSEUM.townId)) ?? []).slice(0, VAN_TILES_AWAY);
    return this.vanRoad;
  }

  private vanTile(): { x: number; y: number } | null {
    const road = isFollowing(this.story) || vanWaits(this.story) ? this.roadToVan() : [];
    return road[road.length - 1] ?? null;
  }

  /** Puts out whatever Chapter 8 has standing about now: the van, or the submarine with its crew and passengers. */
  private placeChapter8(): void {
    const van = this.vanTile();
    if (van && !this.van) this.van = this.drawSuitsVan(van.x * TILE_SIZE - 6, van.y * TILE_SIZE);
    if (!van) {
      this.van?.destroy();
      this.van = null;
    }
    this.placeIsland();
    this.placeManhunt();
    if (!isSubmarineUp(this.story)) {
      for (const drawn of [this.submarine, ...this.passengers]) drawn?.destroy();
      this.submarine = null;
      this.passengers = [];
      return;
    }
    this.submarine ??= this.drawSubmarine({ x: SUBMARINE_DOCK.x + 1, y: SUBMARINE_DOCK.y });
    this.placeHallGuards();
    if (this.passengers.length > 0) return;
    this.passengers = [TUPPENCE, ...PASSENGERS].map((c, i) => this.storyPerson(c, SUBMARINE_PASSENGERS[i], 'left'));
  }

  private storyPerson({ id, name, occupation, appearance }: (typeof STORY_CAST)[number], home: { x: number; y: number }, facing: 'left' | 'down'): NpcSprite {
    ensureCharacterTextures(this, id, appearance);
    return new NpcSprite(this, { id, name, occupation, home, facing, appearance, dialogue: { firstMeeting: [], returning: [] } });
  }

  /** The party's over: Tuppence and the men in suits set off for the van, and everyone else drifts away. */
  private afterParty(scene: StagedScene): void {
    this.researcherJoins();
    const off = LED_AWAY.map(({ id }) => this.storyCastSprites.find((s) => s.definition.id === id)).filter((s): s is NpcSprite => !!s);
    this.storyCastSprites = this.storyCastSprites.filter((s) => !off.includes(s));
    this.sendStoryCastOff(buildingById(scene.buildingId).door);
    this.placeChapter8();
    this.leadAway(off);
  }

  private leadAway(sprites: NpcSprite[]): void {
    const van = this.vanTile();
    if (!van) return;
    this.ledAway = sprites;
    for (const sprite of sprites) sprite.walk(findPath(this.grid, sprite.tile, van) ?? []);
    this.overheardAt = this.time.now;
  }

  /** They walk ahead of the player, and dawdle if the player falls behind. At the van, they climb in. */
  private walkLedAway(deltaMs: number): void {
    if (!isFollowing(this.story) || this.conversation || this.storyStaging.isPlaying) return;
    // (After loading a game: they start again from the Colosseum.)
    if (this.ledAway.length === 0) {
      const road = this.roadToVan();
      if (road.length > 0) this.leadAway(LED_AWAY.map((c, i) => this.storyPerson(c, road[Math.max(0, 4 - 2 * i)], 'down')));
      return;
    }
    const here = this.playerTile();
    const [, tuppence] = this.ledAway;
    if (Math.hypot(tuppence.tile.x - here.x, tuppence.tile.y - here.y) <= LEAD_TILES) {
      // A little slower than the player, so they can be kept up with.
      for (const sprite of this.ledAway) {
        sprite.stepAlong(deltaMs * (Player.SPEED / NpcSprite.SPEED) * 0.85, () => false);
        if (!sprite.isWalking) sprite.setVisible(false);
      }
      const next = ON_THE_WAY[this.overheard];
      const speaker = next && this.ledAway.find((s) => s.definition.id === (next.speaker === 'tuppence' ? TUPPENCE.id : next.speaker === 'smith' ? CREW[0].id : CREW[1].id));
      if (speaker?.visible && this.time.now - this.overheardAt > OVERHEARD_MS) {
        new SpeechBubble(this, speaker, next.text, OVERHEARD_MS - 200);
        this.overheard++;
        this.overheardAt = this.time.now;
      }
    }
    if (this.ledAway.some((s) => s.isWalking)) return;
    for (const sprite of this.ledAway) sprite.destroy();
    this.ledAway = [];
    this.story = reachedVan(this.story);
    this.storyCheckedAt = -Infinity;
    if (this.van) this.tweens.add({ targets: this.van, y: this.van.y - 1, duration: 90, yoyo: true, repeat: -1 });
    this.ui.showNotice(`They've helped ${TUPPENCE.name} into a van, and the engine is running. The back doors are open!`, 6000);
    this.saveNow();
  }

  /** The van's back doors or the submarine's hatch, when the player is at one: what it says, and where it goes. */
  private storyDoor(): { prompt: string; go: () => void } | null {
    if (this.riding) return null;
    const here = this.playerTile();
    const within = (tile: { x: number; y: number }, reach: number) => Math.max(Math.abs(tile.x - here.x), Math.abs(tile.y - here.y)) <= reach;
    const ranch = this.ranchDoor(within);
    if (ranch) return ranch;
    const van = vanWaits(this.story) ? this.vanTile() : null;
    if (van && within(van, 2)) return { prompt: VAN_PROMPT, go: () => this.rideVan() };
    if (isSubmarineUp(this.story) && within(SUBMARINE_DOCK, 1)) return { prompt: HATCH_PROMPT, go: () => this.boardSubmarine() };
    if (isCouncilOpen(this.story) && COUNCIL_BUILDING && within(COUNCIL_BUILDING.door, 1)) return { prompt: COUNCIL_DOOR_PROMPT, go: () => this.enterCouncil() };
    const stop = this.campaignStop();
    if (stop) return stop;
    if (this.electionDesk && within(this.deskTile(), 2)) return { prompt: DESK_PROMPT, go: () => this.openElectionDesk() };
    if (!isIslandOpen(this.story)) return null;
    if (isAboard(here) && within(SUBMARINE_HELM, 2)) return { prompt: HELM_PROMPT, go: () => this.sailToIsland() };
    if (!isIslandPatch(here)) return null;
    const { buyer } = this;
    if (buyer && !isInPavilion(buyer.sprite.tile) && within(buyer.sprite.tile, STRIKE_TILES)) return { prompt: BUYER_PROMPT, go: () => this.strikeBuyer() };
    if (this.hallBarriers.has(PEN_GUARD.id) && within(PEN_GAP, 1)) return { prompt: PEN_PROMPT, go: () => this.fetchGroup('kitchen') };
    if (!isSold(this.story) && groupsLeft(this.story).some((g) => g.id === 'block') && within(AUCTION_BLOCK, 1)) return { prompt: BLOCK_PROMPT, go: () => this.ui.showNotice(BLOCK_NOT_YET, 7000) };
    if (COUNCIL_SEATS_KEPT.some((seat) => within(seat, 1))) return { prompt: KEPT_PROMPT, go: () => this.ui.showNotice(KEPT_SEATS, 7000) };
    const group = groupsLeft(this.story).find(({ id }) => id !== 'block' && GROUP_SPOTS[id].some((spot) => within(spot, 1)));
    if (group) return { prompt: FREE_PROMPT[group.way], go: () => this.talkToGroup(group) };
    if (within(ISLAND_RINGS, 2)) return { prompt: ISLAND_RINGS_PROMPT, go: () => this.ui.showNotice(ISLAND_RINGS_SAY, 7000) };
    if (within(JETTY, 2)) return { prompt: JETTY_PROMPT, go: () => (allFreed(this.story) ? this.askFate() : this.sailBack()) };
    return null;
  }

  /** A journey: a few seconds in the dark with a line to read, then the player is there. */
  private travel(line: string, go: () => void, arrived: () => void): void {
    this.riding = true;
    this.player.move(null);
    this.ui.setPrompt(null);
    this.ui.showNotice(line, 4500);
    const camera = this.cameras.main;
    camera.fadeOut(500, 0, 0, 0);
    this.time.delayedCall(3200, () => {
      go();
      this.placeChapter8();
      camera.fadeIn(700, 0, 0, 0);
      this.time.delayedCall(800, () => {
        this.riding = false;
        arrived();
        this.saveNow();
      });
    });
  }

  /** Hidden in the back, all the way to the Blue Lagoon. */
  private rideVan(): void {
    this.travel(
      VAN_RIDE,
      () => {
        this.story = rodeVan(this.story);
        this.movePlayerTo(LAGOON_ARRIVAL);
        this.player.face('right');
      },
      () => {
        // The Lagoon's wild creatures keep clear for a while: the player has somewhere to be.
        this.encounterCooldownUntil = this.game.loop.time + QUIET_AT_LAGOON_MS;
        const lines = lagoonLines(this.story, this.character);
        if (lines && this.companion) this.researcherSays(lines);
        else this.ui.showNotice(AT_THE_LAGOON.gone, 8000);
      },
    );
  }

  private boardSubmarine(): void {
    this.movePlayerTo(SUBMARINE_ENTRANCE);
    this.player.face('right');
    this.ui.showNotice('You climb down the ladder. It smells of floor polish and secrets.', 3000);
  }

  /** Stepping on the mat under the ladder climbs back out. */
  private leaveSubmarine(): void {
    const here = this.playerTile();
    if (here.x !== SUBMARINE_LADDER.x || here.y !== SUBMARINE_LADDER.y) return;
    this.movePlayerTo(SUBMARINE_DOCK);
    this.player.face('left');
    this.encounterCooldownUntil = this.game.loop.time + ENCOUNTER_COOLDOWN_MS;
    this.ui.showNotice('You climb back out into the fresh air.', 2500);
  }

  /** With the crew beaten, Tuppence tells the player about the island as they come near. */
  private watchForTuppence(): void {
    const lines = rescuedLines(this.story);
    const [tuppence] = this.passengers;
    if (!lines || !tuppence || this.conversation || this.inBattle) return;
    const here = this.playerTile();
    if (Math.max(Math.abs(tuppence.tile.x - here.x), Math.abs(tuppence.tile.y - here.y)) > TRAINER_SIGHT_TILES) return;
    this.story = heardTuppence(this.story);
    this.noticeAfterTalk = "The submarine is yours! The wheel is right behind Tuppence. Set sail when you're ready.";
    if (ranchState(this.story) === 'open') this.noticeAfterTalk += ` ${Ranch.NOBODY_GUARDS_IT}`;
    this.conversation = { kind: 'talk', npc: tuppence, speaker: TUPPENCE.name, subtitle: TUPPENCE.occupation, dialogue: new Conversation(lines), heals: false };
    this.player.move(null);
    this.ui.setPrompt(null);
    this.showCurrentLine();
  }

  /** Paper falling over the party. */
  private confettiOver(door: { x: number; y: number }): void {
    const colours = [0xf2c94c, 0xeb5757, 0x56ccf2, 0x6fcf97, 0xbb6bd9];
    for (let i = 0; i < 90; i++) {
      const x = (door.x + Phaser.Math.FloatBetween(-10, 10)) * TILE_SIZE;
      const y = (door.y - 7) * TILE_SIZE;
      const bit = this.add.rectangle(x, y, 2, 3, colours[i % colours.length]).setDepth(CONFETTI_DEPTH).setAlpha(0);
      this.tweens.add({ targets: bit, y: y + 11 * TILE_SIZE, x: x + Phaser.Math.Between(-14, 14), angle: 360, alpha: { from: 1, to: 0.6 }, duration: 3200, delay: i * 130, onComplete: () => bit.destroy() });
    }
  }

  /** The men in suits' van: black, with a towel painted on it. */
  private drawSuitsVan(x: number, y: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics({ x, y }).setDepth(y + 14);
    g.fillStyle(0x22222a).fillRect(1, 1, 19, 11).fillRect(20, 5, 8, 7); // body and bonnet
    g.fillStyle(0x3a3a46).fillRect(1, 1, 19, 2); // roof
    g.fillStyle(0x9fd3ea).fillRect(20, 3, 5, 4); // windscreen
    g.fillStyle(0xf4f4f4).fillRect(7, 4, 7, 5).fillStyle(0xe58fb0).fillRect(7, 6, 7, 1); // the towel
    g.fillStyle(0x000000).fillCircle(7, 12, 2.5).fillCircle(22, 12, 2.5); // wheels
    g.fillStyle(0xeb5757).fillRect(0, 8, 1, 2); // tail light
    return g;
  }

  /** The submarine, its stern on this tile, rocking on the water. */
  private drawSubmarine(at: { x: number; y: number }): Phaser.GameObjects.Graphics {
    const x = at.x * TILE_SIZE;
    const y = at.y * TILE_SIZE;
    const g = this.add.graphics({ x, y }).setDepth(y);
    g.fillStyle(0xffffff, 0.35).fillEllipse(62, 14, 132, 18); // foam
    g.fillStyle(0x2f3b45).fillRoundedRect(0, -2, 124, 18, 9); // hull
    g.fillStyle(0x465663).fillRoundedRect(4, -1, 116, 6, 3);
    g.fillStyle(0x2f3b45).fillRoundedRect(46, -16, 30, 18, 4); // tower
    g.fillStyle(0x465663).fillRect(48, -15, 26, 3);
    g.fillStyle(0x2f3b45).fillRect(66, -28, 2, 13).fillRect(66, -28, 7, 3); // periscope
    g.fillStyle(0xf2c94c).fillCircle(24, 8, 2.5).fillCircle(38, 8, 2.5).fillCircle(86, 8, 2.5).fillCircle(100, 8, 2.5); // portholes
    g.fillStyle(0xc77a3a).fillRect(6, -4, 8, 3); // hatch
    this.tweens.add({ targets: g, y: y + 2, duration: 1700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    return g;
  }

  // --- Chapter 8: the island (story/island.ts) ---

  /** Puts out everyone on the island while the player can sail there, and clears them away once its fate is settled. */
  private placeIsland(): void {
    if (!isIslandOpen(this.story)) {
      // (After Chapter 8 the patrols are the police's.)
      if (!fateOf(this.story) || this.story.chapter !== 8) return;
      for (const drawn of [this.sightCones, this.islandSubmarine, ...this.patrols.map((p) => p.sprite), ...[...this.prisoners.values()].flat(), ...this.escaping, ...this.guests]) drawn?.destroy();
      this.sightCones = this.islandSubmarine = null;
      this.patrols = [];
      this.prisoners.clear();
      this.escaping = [];
      this.guests = [];
      this.auction.refresh();
      return;
    }
    if (this.guests.length > 0) return;
    this.auction.refresh();
    this.islandSubmarine = this.drawSubmarine(onIsland(-8, 16));
    this.sendOnPatrol(guardsLeft(this.story), PATROLS);
    for (const { id, people } of groupsLeft(this.story)) this.prisoners.set(id, people.map((c, i) => this.storyPerson(c, GROUP_SPOTS[id][i], 'left')));
    const beaten = hostsBeaten(this.story);
    this.guests = GUESTS.filter((g) => !beaten.includes(g.id)).map((g) => this.storyPerson(g, onIsland(...g.at), 'down'));
    if (!beaten.includes(PEN_GUARD.id)) this.blockWay(PEN_GUARD.id, PEN_GAP);
    if (!isSold(this.story)) return void this.guests.find((g) => g.definition.id === BUYER.id)?.face('up');
    // (The game was closed with Lot Ten sold: they're out in the garden already.)
    this.buyerSetsOff();
    const [nell] = this.prisoners.get('block') ?? [];
    for (const [sprite, at] of [[this.buyer?.sprite, BUYERS_WALK[0]], [nell, { x: BUYERS_WALK[0].x - 1, y: BUYERS_WALK[0].y }]] as const) {
      sprite?.halt();
      (sprite?.body as Phaser.Physics.Arcade.Body | undefined)?.reset((at.x + 0.5) * TILE_SIZE, (at.y + 0.5) * TILE_SIZE);
    }
  }

  /** Whoever bought Lot Ten, once they're on their way. */
  private get buyer() {
    return this.patrols.find((p) => p.trainer.id === BUYER.id) ?? null;
  }

  /** The hammer has come down: the buyer gets up, collects Lot Ten, and leaves by the garden. From then on they're like a guard on patrol, but for looking about them indoors. */
  private buyerSetsOff(): void {
    const sprite = this.guests.find((g) => g.definition.id === BUYER.id);
    if (!sprite || this.buyer) return;
    this.guests = this.guests.filter((g) => g !== sprite);
    this.buyerTrail = [];
    this.patrols.push({ trainer: BUYER, sprite, round: BUYERS_WALK, corner: 0 });
    // (By way of the block, to collect what they've paid for.)
    const block = { x: AUCTION_BLOCK.x, y: AUCTION_BLOCK.y + 1 };
    sprite.walk([...(findPath(this.grid, sprite.tile, block) ?? []), ...(findPath(this.grid, block, BUYERS_WALK[0]) ?? [])]);
  }

  /** Lot Ten is led along two steps behind her buyer. */
  private leadLotTen(deltaMs: number): void {
    const [nell] = this.prisoners.get('block') ?? [];
    const { buyer } = this;
    if (!nell || !buyer) return;
    const at = buyer.sprite.tile;
    const last = this.buyerTrail.at(-1);
    const near = Math.max(Math.abs(at.x - nell.tile.x), Math.abs(at.y - nell.tile.y));
    // (She waits on the block until she's fetched.)
    if ((!last && near <= 1) || (last && (last.x !== at.x || last.y !== at.y))) this.buyerTrail.push(at);
    if (!nell.isWalking && this.buyerTrail.length > 2) nell.walk([this.buyerTrail.shift()!]);
    nell.stepAlong(deltaMs * GUARD_PACE, () => false);
  }

  /** From behind, and all at once: the player's strongest creature, and then nobody owns Nell. */
  private strikeBuyer(): void {
    const { buyer } = this;
    const [strongest] = [...this.playerState.party].sort((a, b) => b.level - a.level);
    if (!buyer || !strongest) return;
    this.riding = true;
    this.player.move(null);
    this.ui.setPrompt(null);
    this.sightCones?.clear();
    this.patrols = this.patrols.filter((p) => p !== buyer);
    const { sprite } = buyer;
    sprite.halt();
    const pet = this.add.image(this.player.x, this.player.y, creatureTextureKey(strongest.speciesId)).setDepth(sprite.depth + 40);
    this.tweens.add({ targets: pet, x: sprite.x, duration: 380, ease: 'Sine.in' });
    this.tweens.add({ targets: pet, y: sprite.y - 26, duration: 230, ease: 'Sine.out' });
    this.tweens.add({ targets: pet, y: sprite.y, delay: 230, duration: 150, ease: 'Quad.in' });
    this.time.delayedCall(380, () => {
      this.cameras.main.shake(220, 0.007);
      this.tweens.add({ targets: sprite, scaleY: 0.1, alpha: 0, duration: 260, onComplete: () => sprite.destroy() });
      this.tweens.add({ targets: pet, alpha: 0, delay: 700, duration: 300, onComplete: () => pet.destroy() });
    });
    this.time.delayedCall(1300, () => {
      this.riding = false;
      this.unseenUntil = this.time.now + UNSEEN_MS;
      this.countForBadge('assassinations');
      this.conversation = { kind: 'talk', npc: null, speaker: 'In the flowerbed', subtitle: '', dialogue: new Conversation([...STRUCK]), heals: false, then: 'group-leaves', trainerId: 'block' };
      this.showCurrentLine();
    });
  }

  /** Puts guards or police out on their patrols. The player has a moment before they're noticed. */
  private sendOnPatrol(trainers: readonly RoadTrainer[], rounds: Readonly<Record<string, readonly { x: number; y: number }[]>>): void {
    this.sightCones = this.add.graphics().setDepth(SIGHT_CONE_DEPTH);
    this.patrols = trainers.map((trainer) => ({ trainer, sprite: this.storyPerson(trainer, rounds[trainer.id][0], 'down'), round: rounds[trainer.id], corner: 0 }));
    this.unseenUntil = this.time.now + UNSEEN_MS;
  }

  private sailToIsland(): void {
    this.travel(
      SAILING_OUT,
      () => {
        this.movePlayerTo(JETTY);
        this.player.face('right');
      },
      () => {
        this.unseenUntil = this.time.now + UNSEEN_MS;
        // The researcher has their say the first time.
        if (this.companion && groupsLeft(this.story).length === GROUPS.length && !this.saidAshore) {
          this.saidAshore = true;
          this.noticeAfterTalk = ASHORE;
          this.researcherSays(ASHORE_WITH);
        } else this.ui.showNotice(ASHORE, 9000);
      },
    );
  }

  private sailBack(): void {
    this.travel(
      SAILING_BACK,
      () => this.movePlayerTo(SUBMARINE_DOCK),
      () => (this.encounterCooldownUntil = this.game.loop.time + QUIET_AT_LAGOON_MS),
    );
  }

  /** While the player is ashore: the guards patrol and look about, freed prisoners run for the jetty, and the guests want more ice. */
  private walkIsland(deltaMs: number): void {
    const here = this.playerTile();
    if (!isIslandPatch(here) || !isIslandOpen(this.story)) return;
    if (!this.conversation && !this.inBattle && !this.riding && !this.ui.openPopup && !this.storyStaging.isPlaying) this.leadLotTen(deltaMs);
    if (isInPavilion(here) && !this.saidPavilion && !this.conversation && groupsLeft(this.story).some((g) => g.id === 'block')) {
      this.saidPavilion = true;
      this.ui.showNotice(PAVILION, 8000);
    }
    for (const sprite of [...this.escaping]) {
      if (sprite.isWalking) sprite.stepAlong(deltaMs * 2.4, () => false);
      if (sprite.isWalking) continue;
      this.escaping = this.escaping.filter((s) => s !== sprite);
      sprite.destroy();
    }
    if (this.conversation || this.inBattle || this.riding || this.ui.openPopup || this.storyStaging.isPlaying) return;
    // (In the pavilion the auction does the talking: see AuctionStage.)
    if (isInPavilion(here) || this.time.now - this.guestSpokeAt < GUEST_TALKS_MS) return;
    const guest = this.guests.find(({ tile }) => Math.max(Math.abs(tile.x - here.x), Math.abs(tile.y - here.y)) <= 3);
    if (!guest) return;
    this.guestSpokeAt = this.time.now;
    new SpeechBubble(this, guest, Phaser.Utils.Array.GetRandom([...GUESTS.find((g) => g.id === guest.definition.id)!.says]), GUEST_TALKS_MS - 1200);
  }

  /** The guards or police walk their rounds while the player is about, and challenge them if they see them. */
  private walkPatrols(deltaMs: number): void {
    const here = this.playerTile();
    const about = isIslandPatch(here) ? isIslandOpen(this.story) : isManhunt(this.story) && Math.hypot(here.x - HIDEOUT.x, here.y - HIDEOUT.y) < MANHUNT_TILES;
    if (!about) return;
    if (this.conversation || this.inBattle || this.riding || this.ui.openPopup || this.storyStaging.isPlaying) return;
    this.sightCones?.clear();
    const noticing = this.time.now >= this.unseenUntil;
    let spotter: (typeof this.patrols)[number] | null = null;
    for (const patrol of this.patrols) {
      const { sprite } = patrol;
      if (!sprite.isWalking) {
        patrol.corner = (patrol.corner + 1) % patrol.round.length;
        sprite.walk(findPath(this.grid, sprite.tile, patrol.round[patrol.corner]) ?? []);
      }
      sprite.stepAlong(deltaMs * GUARD_PACE, () => false);
      // (The buyer looks where she's going, not about her, until she's outside.)
      if (patrol.trainer.id === BUYER.id && isInPavilion(sprite.tile)) continue;
      const seen = seenFrom(this.grid, sprite.tile, sprite.direction);
      this.sightCones?.fillStyle(0xffe066, noticing ? 0.3 : 0.12);
      for (const { x, y } of seen) this.sightCones?.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      if (seen.some((c) => c.x === here.x && c.y === here.y)) spotter ??= patrol;
    }
    if (spotter && noticing) {
      this.unseenUntil = this.time.now + UNSEEN_MS;
      this.cameras.main.shake(150, 0.004);
      this.directionInput.clear();
      this.challenge(spotter.trainer, spotter.sprite);
    }
  }

  /** After a fight with someone on patrol: everyone healed. Beaten, they're gone; lost, the player is put back where they started. */
  private endPatrolFight(guard: RoadTrainer, won: boolean): void {
    this.playerState = healParty(this.playerState);
    this.unseenUntil = this.time.now + UNSEEN_MS;
    const met = this.patrols.find((p) => p.trainer.id === guard.id);
    if (!won || !met) {
      this.movePlayerTo(isOfficer(guard.id) ? HIDEOUT : JETTY);
      this.ui.showNotice(isOfficer(guard.id) ? POLICE_FLASK.lost : FLASK.lost, 7000);
      return;
    }
    this.story = isOfficer(guard.id) ? beatPursuer(this.story, guard.id) : beatGuard(this.story, guard.id);
    this.noticeAfterTalk = isOfficer(guard.id) ? POLICE_FLASK.won : FLASK.won;
    this.conversation = {
      kind: 'talk',
      npc: met.sprite,
      speaker: guard.name,
      subtitle: guard.occupation,
      dialogue: new Conversation(guard.beaten),
      heals: false,
      then: 'trainer-leaves',
      trainerId: guard.id,
    };
    this.showCurrentLine();
  }

  private talkToGroup(group: ReturnType<typeof groupsLeft>[number]): void {
    const [first] = group.people;
    this.conversation = {
      kind: 'talk',
      npc: this.prisoners.get(group.id)?.[0] ?? null,
      speaker: first.name,
      subtitle: first.occupation,
      dialogue: new Conversation(group.says),
      heals: false,
      then: group.way === 'fight' ? 'group-choice' : 'group-leaves',
      trainerId: group.id,
    };
    this.player.move(null);
    this.ui.setPrompt(null);
    this.showCurrentLine();
  }

  /** What it takes to get a group away: beating whoever has them. */
  private fetchGroup(id: string): void {
    const host = hostOf(id);
    const sprite = host && this.guests.find((g) => g.definition.id === host.id);
    if (host && sprite) this.challenge(host, sprite);
  }

  /** The pen is empty, so the auction ends with Lot Ten: the hammer comes down. */
  private sellLotTen(): void {
    this.player.move(null);
    this.ui.setPrompt(null);
    SpeechBubble.clearAll(this);
    this.conversation = { kind: 'talk', npc: null, speaker: AUCTIONEER, subtitle: 'From the stage', dialogue: new Conversation([...SOLD]), heals: false, then: 'lot-sold' };
    this.showCurrentLine();
  }

  /** After a fight with one of the guests: beaten, their prisoners go free. Lost, the player is put back on the jetty. */
  private endHostFight(host: RoadTrainer, won: boolean): void {
    this.playerState = healParty(this.playerState);
    this.unseenUntil = this.time.now + UNSEEN_MS;
    if (!won) {
      this.movePlayerTo(JETTY);
      this.ui.showNotice(FLASK.lost, 7000);
      return;
    }
    const sprite = this.guests.find((g) => g.definition.id === host.id) ?? this.patrols.find((p) => p.trainer.id === host.id)?.sprite;
    this.guests = this.guests.filter((g) => g !== sprite);
    this.patrols = this.patrols.filter((p) => p.sprite !== sprite);
    this.clearWay(host.id);
    sprite?.halt();
    if (sprite) this.tweens.add({ targets: sprite, alpha: 0, duration: 600, delay: 2500, onComplete: () => sprite.destroy() });
    this.conversation = { kind: 'talk', npc: null, speaker: host.name, subtitle: host.occupation, dialogue: new Conversation(host.id === BUYER.id ? [...host.beaten, ...FREED_BY_FIGHT] : host.beaten), heals: false, then: host.id === PEN_GUARD.id ? 'pen-opens' : 'group-leaves', trainerId: groupOfHost(host.id).id };
    this.showCurrentLine();
  }

  /** A group is free: they run for the submarine. (Nobody here ever looks at the staff.) */
  private sendGroupHome(id: string): void {
    this.story = freeGroup(this.story, id);
    const sprites = this.prisoners.get(id) ?? [];
    this.prisoners.delete(id);
    for (const sprite of sprites) sprite.walk(findPath(this.grid, sprite.tile, JETTY) ?? []);
    this.escaping.push(...sprites);
    const left = groupsLeft(this.story);
    this.ui.showNotice(left.length > 0 ? `They're off to the submarine! Still to find: ${left.map((g) => g.where).join(', ')}.` : "That's everyone! Get back to the submarine.", 6000);
    this.storyCheckedAt = -Infinity;
    this.saveNow();
    if (id === 'kitchen' && isSold(this.story)) this.sellLotTen();
  }

  /** Everyone's aboard: what should happen to the island? */
  private askFate(): void {
    this.openMenu('story-choice', FATE_SPEAKER, fateQuestion(this.playerState.party), [
      { id: 'fate:nuke', label: FATE_LABELS.nuke },
      { id: 'fate:report', label: FATE_LABELS.report },
      { id: 'fate:later', label: FATE_LABELS.later },
    ]);
  }

  private onFateChoice(id: string): void {
    if (id === 'nuke' || id === 'report') {
      this.openMenu('story-choice', FATE_SPEAKER, FATE_SURE[id], [
        { id: 'fate:later', label: FATE_SURE_LABELS.later },
        { id: `fate:${id}-sure`, label: FATE_SURE_LABELS[id] },
      ]);
    } else if (id === 'nuke-sure') {
      this.story = decideFate(this.story, 'nuked');
      this.storyCheckedAt = -Infinity;
      this.saveNow();
    } else if (id === 'report-sure') {
      this.story = decideFate(this.story, 'reported');
      this.travel(
        'The submarine turns for the capital, as fast as it will go.',
        () => {
          if (COUNCIL_BUILDING) this.movePlayerTo(COUNCIL_BUILDING.door);
        },
        () => (this.storyCheckedAt = -Infinity),
      );
    }
  }

  /**
   * Baby Nuke: the whole island in view, the blast, the crater it leaves, and
   * the toxic cloud. Used by the player's own creature from the submarine, or
   * by the Council, from far away.
   */
  private destroyIsland(): void {
    const fate = fateOf(this.story)!;
    const { party } = this.playerState;
    const [before, bang, after] = NUKE_CAPTIONS[fate].map((line) => withNuker(line, party));
    const camera = this.cameras.main;
    const zoom = camera.zoom;
    const middle = { x: (ISLAND_MIDDLE.x + 0.5) * TILE_SIZE, y: (ISLAND_MIDDLE.y + 0.5) * TILE_SIZE };
    const extras: Phaser.GameObjects.GameObject[] = [];
    this.riding = true;
    this.player.move(null);
    this.ui.setPrompt(null);
    this.objective = null;
    this.ui.setObjective(null);
    camera.fadeOut(400, 0, 0, 0);
    const steps: [number, () => void][] = [
      [500, () => {
        // Everyone is well away: the player comes ashore in the capital.
        if (fate === 'nuked' && COLOSSEUM) this.movePlayerTo(COLOSSEUM.door);
        this.placeChapter8();
        const deck = onIsland(-6, 15);
        if (fate === 'nuked') {
          const user = nuker(party);
          extras.push(this.drawSubmarine(onIsland(-10, 16)));
          if (user) extras.push(this.add.image((deck.x - 1) * TILE_SIZE, deck.y * TILE_SIZE - 4, creatureTextureKey(user.creature.speciesId)).setScale(3).setDepth(CONFETTI_DEPTH));
        }
        camera.stopFollow();
        camera.setZoom(zoom * ISLAND_ZOOM);
        // (With room on the left for the submarine.)
        camera.centerOn(middle.x - (fate === 'nuked' ? 5 * TILE_SIZE : 0), middle.y);
        camera.fadeIn(500, 0, 0, 0);
        this.ui.showNotice(before, 2600);
      }],
      [3000, () => {
        const from = fate === 'nuked' ? { x: onIsland(-6, 15).x * TILE_SIZE, y: onIsland(-6, 14).y * TILE_SIZE } : { x: middle.x + 120, y: middle.y - 330 };
        const bomb = this.add.graphics({ x: from.x, y: from.y }).setDepth(CONFETTI_DEPTH + 1);
        bomb.fillStyle(0x2b2b33).fillCircle(0, 0, 9).fillRect(-3, -13, 6, 5);
        bomb.fillStyle(0xf2c94c).fillCircle(-3, -2, 1.5).fillCircle(3, -2, 1.5); // its eyes
        bomb.lineStyle(1.5, 0xf2c94c).beginPath().arc(0, 1, 4, 0.2, Math.PI - 0.2).strokePath(); // and its smile
        this.tweens.add({ targets: bomb, x: middle.x, duration: 1300 });
        this.tweens.chain({
          targets: bomb,
          tweens: fate === 'nuked'
            ? [{ y: from.y - 110, duration: 650, ease: 'Quad.out' }, { y: middle.y, duration: 650, ease: 'Quad.in' }]
            : [{ y: middle.y, duration: 1300, ease: 'Quad.in' }],
          onComplete: () => bomb.destroy(),
        });
        this.ui.showNotice(bang, 2600);
      }],
      [4350, () => {
        const crater = islandTiles(true).filter(({ x, y, tile }) => this.grid[y][x] !== tile);
        this.grid = withIsland(this.grid, true);
        playPowerEffect(this, 'fire', { center: middle, radiusTiles: 26, destroyed: crater, showDestroyed: ({ x, y }) => this.ground.putTileAt(this.grid[y][x], x, y) });
        camera.shake(2200, 0.02);
      }],
      [6600, () => {
        this.ui.showNotice(after, 6000);
        for (let i = 0; i < 46; i++) {
          const puff = this.add
            .circle(middle.x + Phaser.Math.Between(-90, 90), middle.y + Phaser.Math.Between(-60, 60), Phaser.Math.Between(18, 34), i % 4 === 0 ? 0xb8e04a : i % 3 === 0 ? 0x4f8a2a : 0x7fc241)
            .setAlpha(0)
            .setScale(0.3)
            .setDepth(CONFETTI_DEPTH);
          extras.push(puff);
          this.tweens.add({ targets: puff, alpha: 0.6, scale: Phaser.Math.FloatBetween(1.4, 2.6), x: puff.x + Phaser.Math.Between(-150, 170), y: puff.y - Phaser.Math.Between(10, 120), duration: 4200, delay: i * 25, ease: 'Sine.out' });
        }
      }],
      [11800, () => camera.fadeOut(500, 0, 0, 0)],
      [12400, () => {
        for (const extra of extras) {
          this.tweens.killTweensOf(extra);
          extra.destroy();
        }
        camera.setZoom(zoom);
        camera.startFollow(this.player, true);
        camera.fadeIn(600, 0, 0, 0);
        this.story = launched(this.story);
        this.riding = false;
        this.storyCheckedAt = -Infinity;
        this.saveNow();
      }],
    ];
    for (const [at, step] of steps) this.time.delayedCall(at, step);
  }

  private afterChapter8(scene: StagedScene): void {
    this.researcherJoins();
    this.sendStoryCastOff(buildingById(scene.buildingId).door);
    this.placeChapter8();
    this.ui.showNotice(`That ends Chapter 8. A toxic cloud is on its way.${ranchState(this.story) === 'open' ? ` ${Ranch.NOBODY_GUARDS_IT}` : ''}`, 14000);
  }

  // --- Chapter 9: the police and the Council (story/manhunt.ts) ---

  /** Puts out the police while they're hunting the player, the Presidential building's guards, and the Council. */
  private placeManhunt(): void {
    this.placeElectionDesk();
    if (this.story.chapter < 9) return;
    if (!isManhunt(this.story)) {
      for (const drawn of [this.sightCones, ...this.patrols.map((p) => p.sprite)]) drawn?.destroy();
      this.sightCones = null;
      this.patrols = [];
    } else if (!this.sightCones) this.sendOnPatrol(officersOut(this.story), BEATS_WALKED);
    this.placePets();
    if (!isCouncilOpen(this.story) || this.hallCast.length > 0) return;
    this.placeHallGuards();
    this.hallCast = COUNCIL.map((c, i) => this.storyPerson(c, COUNCIL_SEATS[i], 'down'));
    const rival = rivalOf(this.story);
    if (rival) this.hallCast.push(this.storyPerson({ id: RIVAL_ID, name: rival.name, occupation: 'Has had badges made', appearance: rival.look }, COUNCIL_RIVAL, 'left'));
  }

  /** The police have found the player: Tuppence gets them away to the edge of the city. */
  private getAway(): void {
    this.travel(
      GETAWAY,
      () => {
        for (const sprite of this.storyCastSprites) sprite.destroy();
        this.storyCastSprites = [];
        this.movePlayerTo(HIDEOUT);
        this.player.face('up');
      },
      () => {
        this.unseenUntil = this.time.now + UNSEEN_MS;
        this.ui.showNotice(HIDEOUT_NOTICE, 10000);
      },
    );
  }

  /** Tuppence says something, or asks. */
  private tuppenceSays(lines: string[], choices: ChoiceOption[] = []): void {
    this.player.move(null);
    this.ui.setPrompt(null);
    this.conversation = { kind: choices.length > 0 ? 'story-choice' : 'talk', npc: null, speaker: TUPPENCE.name, subtitle: TUPPENCE.occupation, dialogue: new Conversation(lines, choices), heals: false };
    this.showCurrentLine();
  }

  /** A lift to the campaign's next town. */
  private offerRide(): void {
    if (this.storyStaging.isPlaying || this.conversation || this.riding || this.inBattle || isInCouncil(this.playerTile())) return;
    if (this.rideDue && isRaceOn(this.story) && isDone(this.story, CHAPTER_10_BEATS.desk)) this.offerCampaignRide();
  }

  /** Moves the view this many tiles up from the player, or back to them (0). */
  private lookUp(tiles: number): void {
    this.tweens.add({ targets: this.cameras.main.followOffset, y: tiles * TILE_SIZE, duration: 500, ease: 'Sine.inOut' });
  }

  private enterCouncil(): void {
    this.movePlayerTo(COUNCIL_ENTRANCE);
    this.player.face('up');
    this.ui.showNotice(COUNCIL_INSIDE, 3000);
  }

  /** Stepping on the doormat takes the player back out to the street. */
  private leaveCouncil(): void {
    const here = this.playerTile();
    if (here.x !== COUNCIL_EXIT.x || here.y !== COUNCIL_EXIT.y || !COUNCIL_BUILDING) return;
    this.movePlayerTo(COUNCIL_BUILDING.door);
    this.player.face('down');
    this.unseenUntil = this.time.now + UNSEEN_MS;
    this.ui.showNotice('You step back out into the street.', 2500);
  }

  /** The Council has shown its hand. The police are called off: the Council has something bigger, and here it comes. */
  private afterCouncil(): void {
    this.cameras.main.shake(700, 0.008);
    this.placeManhunt();
  }

  /** The hybrids in the chamber, while the Council is there: glowing until beaten. */
  private placePets(): void {
    for (const drawn of this.pets) drawn.destroy();
    this.pets = [];
    if (!isCouncilOpen(this.story) || isManhunt(this.story)) return;
    const left = new Set(hybridsLeft(this.story).map((c) => c.speciesId));
    HYBRIDS.forEach(({ id }, i) => {
      const x = (COUNCIL_PETS[i].x + 0.5) * TILE_SIZE;
      const y = COUNCIL_PETS[i].y * TILE_SIZE;
      const depth = (COUNCIL_PETS[i].y + 1) * TILE_SIZE;
      const image = this.add.image(x, y, creatureTextureKey(id)).setScale(2).setDepth(depth).setFlipX(COUNCIL_PETS[i].x < COUNCIL_ENTRANCE.x);
      this.pets.push(image);
      // The player's own creature shows through the one it's in, and stands beside it once it's beaten.
      const { taken } = this.story;
      if (taken?.hybridId === id) {
        const own = this.add.image(left.has(id) ? x : x + (image.flipX ? TILE_SIZE : -TILE_SIZE), left.has(id) ? y : y + TILE_SIZE, creatureTextureKey(taken.creature.speciesId)).setDepth(depth + 1);
        this.pets.push(own);
        if (left.has(id)) this.tweens.add({ targets: own.setAlpha(0), alpha: 0.85, duration: 900, hold: 500, repeatDelay: 1400, yoyo: true, repeat: -1 });
      }
      if (!left.has(id)) return;
      this.tweens.add({ targets: image, y: y - 2, duration: 700 + i * 60, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      this.pets.push(createHybridGlow(this, x, y, 32, id).setDepth(depth - 1));
    });
  }

  /** The player against whichever hybrids are left, everyone healed first. */
  private startHybridBattle(): void {
    this.playerState = healParty(this.playerState);
    const { party } = this.playerState;
    const foes = hybridsLeft(this.story);
    if (party.length === 0 || foes.length === 0) return;
    const teamHealth = foes.reduce((sum, c) => sum + c.health, 0);
    const ally = hybridAlly(this.story);
    const { taken } = this.story;
    this.inBattle = true;
    this.directionInput.clear();
    this.player.move(null);
    this.ui.setPrompt(null);
    const data: BattleSceneData = {
      player: party[0],
      party,
      wild: foes[0],
      foes,
      trainer: true,
      ownerName: 'The Council',
      chamber: true,
      ally,
      opening: [...(ally ? [OUT_OF_PLASTERS.replace('{researcher}', ally.name)] : []), ...(taken && foes.some((c) => c.speciesId === taken.hybridId) ? [takenWords(FAMILIAR_EYES, taken)] : [])],
      canRecruit: false,
      foods: {},
      bag: this.world.people[PLAYER_ID].items,
      onEnd: (state, _foods, itemsUsed) => {
        for (const item of itemsUsed) this.world = usedItem(this.world, item);
        this.playerState = { ...this.playerState, party: [...state.party] };
        this.learnFromBattle(state.active, state, teamHealth - state.foes.reduce((sum, c) => sum + Math.max(0, c.health), 0));
        this.playerState = healParty(this.playerState);
        this.story = foughtHybrids(this.story, state.foes);
        this.directionInput.clear();
        this.inBattle = false;
        this.storyCheckedAt = -Infinity;
        this.scene.resume();
        // Beaten, the player is got out to the street; if they won, the last scene follows by itself.
        if (state.outcome !== 'won') this.draggedOut();
        else this.placePets();
        this.saveNow();
      },
    };
    this.scene.pause();
    this.scene.launch('BattleScene', data);
  }

  private draggedOut(): void {
    this.travel(
      PETS_LOST,
      () => {
        if (COUNCIL_BUILDING) this.movePlayerTo(COUNCIL_BUILDING.door);
        this.player.face('down');
      },
      () => this.ui.showNotice(TRY_AGAIN, 9000),
    );
  }

  /** The Police Chief leads the Council away, the pets wander off, and Chapter 9 is over. */
  private afterHybrids(): void {
    const leaving = [...this.hallCast, ...this.storyCastSprites, ...this.pets];
    this.hallCast = [];
    this.storyCastSprites = [];
    this.pets = [];
    this.tweens.add({ targets: leaving, alpha: 0, duration: 1200, onComplete: () => leaving.forEach((drawn) => drawn.destroy()) });
    const { taken } = this.story;
    if (taken) {
      const { creature, learned } = changed(taken);
      const back = giveBack(this.world, this.story);
      this.world = back.world;
      this.story = back.story;
      const where = back.carried ? 'with you' : 'and waiting in the kennel';
      const learnt = learned ? `, and it knows ${getMove(learned).name}` : '';
      this.ui.showNotice(takenWords(BACK_AGAIN, taken).replace('{where}', where).replace('{level}', String(creature.level)).replace('{learned}', learnt), 6000);
      this.time.delayedCall(6200, () => this.ui.showNotice(ENDS_CHAPTER_9, 14000));
    } else this.ui.showNotice(ENDS_CHAPTER_9, 14000);
    this.placeElectionDesk();
  }

  // --- Chapter 10: the election (story/presidentRace.ts) ---

  private deskTile(): { x: number; y: number } {
    const door = COUNCIL_BUILDING?.door ?? this.playerTile();
    const spot = [3, -3, 4, -4, 2, -2].map((dx) => ({ x: door.x + dx, y: door.y + 2 })).find(({ x, y }) => !SOLID_TILES.includes(this.grid[y]?.[x]));
    return spot ?? this.walkFrom(door, 3);
  }

  /** The Police Chief's desk outside the Presidential building, while the race is on. */
  private placeElectionDesk(): void {
    if (!isRaceOn(this.story)) {
      for (const drawn of this.electionDesk ?? []) drawn.destroy();
      this.electionDesk = null;
      return;
    }
    if (this.electionDesk) return;
    const tile = this.deskTile();
    const [x, y] = [tile.x * TILE_SIZE, (tile.y + 1) * TILE_SIZE];
    const desk = this.add.graphics({ x, y }).setDepth(y + 10);
    desk.fillStyle(0x7a4a2a).fillRect(-6, 0, 28, 3).fillStyle(0x5a3520).fillRect(-5, 3, 26, 6); // the desk
    desk.fillStyle(0xf4f4f4).fillRect(-3, -2, 6, 3).fillStyle(0xd9a441).fillCircle(9, -1, 2).fillStyle(0x3d6fd9).fillRect(14, -6, 6, 6); // the list, a biscuit and the ballot box
    this.electionDesk = [this.storyPerson(POLICE_CHIEF, tile, 'down'), desk];
  }

  /** The Police Chief at the desk, if it's out. */
  private deskChief(): NpcSprite[] {
    return (this.electionDesk ?? []).filter((d): d is NpcSprite => d instanceof NpcSprite);
  }

  private openElectionDesk(note?: string): void {
    // The first time, the Chief says how it works before the race counts as begun.
    const menu = deskMenu(this.world, startRace(this.world, this.story), note ?? deskMenu(this.world, this.story).line);
    this.story = startRace(this.world, this.story);
    this.storyCheckedAt = -Infinity;
    const ride = rideMenu(this.world, this.story, this.character);
    const first: ChoiceOption[] = isDebateDue(this.story) ? [{ id: 'camp:debate', label: `Debate ${rivalName(this.story)}` }] : ride ? [{ id: 'camp:rides', label: 'Go and win over the towns' }] : [];
    this.openMenu('story-choice', POLICE_CHIEF.name, menu.line, [...first, ...menu.choices]);
  }

  // --- the campaign (story/campaign.ts) ---

  private campaignContext(): CampaignContext {
    return { townHere: this.townHere(), isNear: (buildingId) => isNear(this.player, buildingById(buildingId).door) };
  }

  /** Tuppence offers a lift to the next town, or to the debate. */
  private offerCampaignRide(): void {
    this.rideDue = false;
    // (Already there.)
    if (isDebateDue(this.story) && this.electionDesk && this.townHere() === CAPITAL) return;
    const under = townUnderWay(this.story);
    if (under && this.townHere() === under) return;
    const menu = rideMenu(this.world, this.story, this.character);
    if (menu) this.tuppenceSays([...(menu.before ? [menu.before] : []), menu.line], menu.choices);
  }

  private afterCampaignScene(scene: StagedScene): void {
    ({ world: this.world, story: this.story } = playedCampaignScene(this.world, this.story, scene));
    this.afterPlayerAction();
    this.storyCheckedAt = -Infinity;
    const town = this.townHere();
    if (isDebateScene(scene)) this.askDebate(0, 0);
    else if (isTownDebateScene(scene)) this.askTownDebate(scene.beatId.slice(scene.beatId.indexOf(':') + 1), 0, 0);
    else if (isHeardScene(scene) && town) this.askTown(town);
  }

  /** What a town is waiting for the player to do here: decide about its problem, or start its debate. */
  private campaignStop(): { prompt: string; go: () => void } | null {
    if (!isRaceOn(this.story)) return null;
    const undecided = townToDecide(this.world, this.story, this.campaignContext());
    if (undecided) return { prompt: SETTLE_PROMPT, go: () => this.askTown(undecided) };
    const ready = this.rivalLeaving || this.storyCastLeaving ? null : townToDebate(this.world, this.story, this.campaignContext());
    return ready ? { prompt: TOWN_DEBATE_PROMPT, go: () => this.startTownDebate(ready) } : null;
  }

  /** The rival comes over, and the town asks its questions. */
  private startTownDebate(townId: string): void {
    const scene = townDebateScene(this.world, this.story, this.character, townId);
    if (scene) this.storyStaging.play(scene, this.time.now);
  }

  private askTownDebate(townId: string, index: number, right: number, said?: string): void {
    const menu = townDebateMenu(this.world, this.story, townId, index, right, said);
    this.openMenu('story-choice', menu.speaker, menu.line, menu.choices);
  }

  private askTown(townId: string): void {
    const menu = decisionMenu(this.world, this.story, this.character, townId, this.playerState.party.length > 0);
    if (menu) this.openMenu('story-choice', TOWNS[townId].name, menu.line, menu.choices);
  }

  private askDebate(index: number, right: number, said?: string): void {
    const menu = debateMenu(this.world, index, right, said);
    this.openMenu('story-choice', POLICE_CHIEF.name, menu.line, menu.choices);
  }

  /** Somebody has the last word, and then whatever's next: the news, and a lift. */
  private lastWord(speaker: string, lines: string[]): void {
    this.player.move(null);
    this.ui.setPrompt(null);
    this.rideDue = true;
    this.storyCheckedAt = -Infinity;
    this.afterPlayerAction();
    this.saveNow();
    this.conversation = { kind: 'talk', npc: null, speaker, subtitle: '', dialogue: new Conversation(lines), heals: false };
    this.showCurrentLine();
  }

  /** The player's creatures, healed first, against somebody's in the campaign. */
  private campaignFight(name: string, team: readonly Creature[], done: (won: boolean) => void): void {
    this.playerState = healParty(this.playerState);
    this.fightGang(team.map((creature, index) => ({ kind: 'carried' as const, personId: 'campaign', index, creature })), name, (won) => {
      this.playerState = healParty(this.playerState);
      done(won);
      // (The researcher stays out of it, as at the pits: with their help one creature could beat anybody.)
    }, { noRetreat: true, ally: undefined });
  }

  private onCampaignChoice(answer: string): void {
    const [act, townId, ...rest] = answer.split(':');
    if (act === 'rides') {
      const menu = rideMenu(this.world, this.story, this.character);
      this.rideDue = false;
      if (menu) this.tuppenceSays([...(menu.before ? [menu.before] : []), menu.line], menu.choices);
    } else if (act === 'ride') {
      const to = rideTo(this.world, this.story, townId);
      if (!to) return;
      this.rideDue = false;
      this.travel(CAMPAIGN_DRIVING, () => {
        this.movePlayerTo(buildingById(to).door);
      }, () => (this.storyCheckedAt = -Infinity));
    } else if (act === 'answer') {
      const kind = rest[0] as AnswerKind;
      if (kind === 'fight') this.campaignFight('The gang', gangTeam(), (won) => this.decideTown(townId, kind, won));
      else this.decideTown(townId, kind);
    } else if (act === 'town-debate') {
      const [index, right, option] = rest.map(Number);
      const heard = answerTown(this.world, this.story, this.character, townId, index, right, option);
      if (index < CAMPAIGN_RULES.townQuestions - 1) return this.askTownDebate(townId, index + 1, heard.right, heard.said);
      this.sendRivalOff(this.playerTile());
      this.finishStop(endTownDebate(this.world, this.story, this.character, townId, heard.right), [heard.said]);
    } else if (act === 'debate') {
      if (rest.length === 0) return this.askDebate(0, 0);
      const [index, right, option] = [Number(townId), Number(rest[0]), Number(rest[1])];
      const heard = answerDebate(this.world, this.story, this.character, index, right, option);
      if (index < CAMPAIGN_RULES.debatePercent.length - 2) return this.askDebate(index + 1, heard.right, heard.said);
      const over = endDebate(this.world, this.story, this.character, heard.right);
      this.story = over.story;
      if (COUNCIL_BUILDING) this.sendRivalOff(COUNCIL_BUILDING.door);
      this.sendStoryCastOff(this.playerTile());
      this.lastWord(POLICE_CHIEF.name, [heard.said, over.line, 'Come to the desk when you want to buy some backers, or hold the vote.']);
    }
  }

  private decideTown(townId: string, kind: AnswerKind, wonFight = false): void {
    this.finishStop(decide(this.world, this.story, this.character, townId, kind, wonFight));
  }

  /** What came of a town's problem or its debate, in the town's words and then the game's. */
  private finishStop(done: Decided | null, first: string[] = []): void {
    if (!done) return this.ui.showNotice("That can't be done just now.", 4000);
    ({ world: this.world, story: this.story } = done);
    this.lastWord(done.speaker, [...first, done.line, ...done.notices.map((n) => `(${n})`)]);
  }

  private onRaceChoice(choice: RaceChoice): void {
    const show = (menu: { line: string; choices: ChoiceOption[] }) => this.openMenu('story-choice', POLICE_CHIEF.name, menu.line, menu.choices);
    switch (choice.kind) {
      case 'leave':
        return;
      case 'list':
        return this.openElectionDesk();
      case 'backer':
        return show(backerMenu(this.world, this.story, choice.id));
      case 'offer': {
        const done = offerBacker(this.world, this.story, this.character, choice.id, choice.amount);
        ({ world: this.world, story: this.story } = done);
        this.afterPlayerAction();
        if (done.result === 'won') return this.openElectionDesk(done.line);
        return show(backerMenu(this.world, this.story, choice.id, done.line));
      }
      case 'ads-menu':
        return show(raceAdvertsMenu(this.world, this.story, this.character));
      case 'ads': {
        const ran = buyRaceAds(this.world, this.story, this.character, choice.coins);
        ({ world: this.world, story: this.story } = ran);
        this.afterPlayerAction();
        return this.openElectionDesk(ran.line);
      }
      case 'let-go': {
        const gone = letGo(this.world, this.story, this.character, choice.id);
        this.story = gone.story;
        this.saveNow();
        return this.openElectionDesk(gone.line);
      }
      case 'ask-vote':
        return show(voteMenu(this.world, this.story, CLOUD_TOWNS.map((id) => ({ id, name: TOWNS[id].name }))));
      case 'vote':
        this.travel(
          COUNTING,
          () => {
            ({ world: this.world, story: this.story } = holdElection(this.world, this.story));
            this.placeElectionDesk();
            if (COUNCIL_BUILDING) this.movePlayerTo(COUNCIL_BUILDING.door);
            this.player.face('down');
            this.afterPlayerAction();
          },
          () => (this.storyCheckedAt = -Infinity),
        );
    }
  }

  /** The last scene has played: the cloud goes out to sea or over the towns, the rival is let loose in the world, and the story is over. */
  private endStory(): void {
    const { world, story, event } = letCloudThrough(this.world, this.story);
    this.world = world;
    this.story = playedChapter10Scene(story);
    if (event) this.ruinCloudTowns();
    this.objective = null;
    this.ui.setObjective(null);
    // The rival's story self leaves; from now on they're one of the townsfolk.
    this.rivalSprite?.destroy();
    this.rivalSprite = null;
    if (COUNCIL_BUILDING) this.sendStoryCastOff(COUNCIL_BUILDING.door);
    this.comeAndGo();
    this.refreshBuildingLabels();
    this.afterPlayerAction();
    this.saveNow();
    this.showCloud(event ? CLOUD_TOWNS : [], () => {
      this.ui.showNotice(endingNotice(this.story, this.character, event), GRAYS_AFTER_MS);
      this.graysAt = this.time.now + GRAYS_AFTER_MS;
    });
  }

  // --- after the election: the Greys (story/grays.ts) ---

  /** They land when the player is outside the Presidential building, say who's who, and wait for an answer. True if that's what's happening now. */
  private playGrays(): boolean {
    if (!COUNCIL_BUILDING || this.riding || this.storyCastLeaving || this.time.now < this.graysAt || !isNear(this.player, COUNCIL_BUILDING.door)) return false;
    if (sideWaits(this.story)) {
      this.askEndSide();
      return true;
    }
    const scene = nextGraysScene(this.story, this.character, this.world);
    if (!scene) return false;
    if (this.grays.isHere) {
      this.storyStaging.play(scene, this.time.now);
      return true;
    }
    this.riding = true;
    this.player.move(null);
    this.ui.setPrompt(null);
    this.ui.showNotice(LANDING, 4500);
    this.cameras.main.shake(2600, 0.002);
    this.grays.land(() => {
      this.riding = false;
      this.storyCheckedAt = -Infinity;
    });
    return true;
  }

  /** The Baron's disguise is off too. (He's drawn as one of the cast, not of the crowd.) */
  private unmaskSwingle(): void {
    redrawCharacterTextures(this, SWINGLE.id, unmasked(SWINGLE.appearance, 0));
    this.storyCastSprites.find((s) => s.definition.id === SWINGLE.id)?.refreshLook();
  }

  private askEndSide(): void {
    if (this.playerState.party.length === 0) return this.ui.showNotice(NO_TEAM, 5000);
    this.openMenu('story-choice', SIDE_SPEAKER, SIDE_ASKS, [
      { id: 'end:greys', label: END_LABELS.greys },
      { id: 'end:vampires', label: END_LABELS.vampires },
    ]);
  }

  private onEndSideChoice(answer: string): void {
    if (answer === 'later') return this.askEndSide();
    const [side, sure] = answer.split('-') as [EndSide, string | undefined];
    if (!sure) {
      this.openMenu('story-choice', SIDE_SPEAKER, SURE[side].replace('{name}', this.character.name), [
        { id: `end:${side}-sure`, label: SURE_LABELS.yes },
        { id: 'end:later', label: SURE_LABELS.later },
      ]);
      return;
    }
    this.story = pickSide(this.story, side);
    this.storyCheckedAt = -Infinity;
    this.saveNow();
  }

  /** The last fight, everyone healed first. Fought once: there's no running from it, and how it ends stands. */
  private startLastFight(): void {
    const side = endSide(this.story);
    this.playerState = healParty(this.playerState);
    const { party } = this.playerState;
    if (!side || party.length === 0) return this.ui.showNotice(NO_TEAM, 5000);
    const foes = lastFoes(side);
    const teamHealth = foes.reduce((sum, c) => sum + c.health, 0);
    this.inBattle = true;
    this.directionInput.clear();
    this.player.move(null);
    this.ui.setPrompt(null);
    const data: BattleSceneData = {
      player: party[0],
      party,
      wild: foes[0],
      foes,
      trainer: true,
      ownerName: FOES_NAME[side],
      ally: lastAlly(side, ALLY_NAME[side]),
      opening: [OPENING[side]],
      canRecruit: false,
      noRetreat: true,
      foods: {},
      bag: this.world.people[PLAYER_ID].items,
      onEnd: (state, _foods, itemsUsed) => {
        for (const item of itemsUsed) this.world = usedItem(this.world, item);
        this.playerState = { ...this.playerState, party: [...state.party] };
        this.learnFromBattle(state.active, state, teamHealth - state.foes.reduce((sum, c) => sum + Math.max(0, c.health), 0));
        this.playerState = healParty(this.playerState);
        this.story = foughtLast(this.story, state.outcome === 'won');
        this.directionInput.clear();
        this.inBattle = false;
        this.storyCheckedAt = -Infinity;
        this.scene.resume();
        this.saveNow();
      },
    };
    this.scene.pause();
    this.scene.launch('BattleScene', data);
  }

  private afterGrays(scene: StagedScene): void {
    this.story = playedGraysScene(this.story, scene);
    this.storyCheckedAt = -Infinity;
    if (startsLastFight(scene)) return this.startLastFight();
    const winner = endWinner(this.story);
    if (scene.beatId !== GRAYS_BEATS.over || !winner) return this.saveNow();
    if (isBiteDue(this.story)) {
      this.world = bitten(this.world);
      this.character = paled(this.character);
      redrawCharacterTextures(this, PLAYER_ID, this.character.look);
      this.player.face(this.player.facing);
      this.cameras.main.flash(400, 200, 220, 255);
    }
    this.objective = null;
    this.ui.setObjective(null);
    // The Greys go up in the beam (or are gone already); everyone else walks home.
    const up = this.storyCastSprites.filter((s) => GREY_IDS.includes(s.definition.id));
    this.storyCastSprites = this.storyCastSprites.filter((s) => !up.includes(s));
    for (const sprite of up) this.tweens.add({ targets: sprite, alpha: 0, duration: 900, onComplete: () => sprite.destroy() });
    if (COUNCIL_BUILDING) {
      this.sendStoryCastOff(COUNCIL_BUILDING.door);
      this.sendRivalOff(COUNCIL_BUILDING.door);
    }
    this.afterPlayerAction();
    this.saveNow();
    this.ui.showNotice(LEAVING[winner], 6000);
    this.grays.leave(winner === 'vampires', () => this.time.delayedCall(2500, () => this.ui.showNotice(graysNotice(this.story, this.character, this.world), 20000)));
  }

  /** Every building in the cloud's towns comes down. */
  private ruinCloudTowns(): void {
    const next = this.grid.map((row) => [...row]);
    for (const building of CLOUD_TOWNS.flatMap((t) => buildingsInWorld(t, this.world.built ?? {}))) {
      for (let y = building.y; y < building.y + building.height; y++) {
        for (let x = building.x; x < building.x + building.width; x++) {
          if (next[y]?.[x] !== TILE.WALL) continue;
          next[y][x] = TILE.RUBBLE;
          this.ground.putTileAt(TILE.RUBBLE, x, y);
        }
      }
    }
    this.grid = next;
  }

  /** The cloud passing over each of these towns in turn, seen from above; or, with none, blowing away over the player's head. */
  private showCloud(townIds: readonly string[], done: () => void): void {
    const camera = this.cameras.main;
    const zoom = camera.zoom;
    const puffs: Phaser.GameObjects.GameObject[] = [];
    const cloudAt = (at: { x: number; y: number }, drift: number) => {
      for (let i = 0; i < 60; i++) {
        const puff = this.add
          .circle(at.x - drift / 2 + Phaser.Math.Between(-140, 140), at.y + Phaser.Math.Between(-110, 110), Phaser.Math.Between(18, 38), i % 4 === 0 ? 0xb8e04a : i % 3 === 0 ? 0x4f8a2a : 0x7fc241)
          .setAlpha(0)
          .setDepth(CONFETTI_DEPTH);
        puffs.push(puff);
        this.tweens.add({ targets: puff, x: puff.x + drift, duration: 4200, delay: i * 12 });
        this.tweens.add({ targets: puff, alpha: 0.55, duration: 1300, yoyo: true, hold: 1000, delay: i * 12 });
      }
    };
    this.riding = true;
    this.player.move(null);
    this.ui.setPrompt(null);
    if (townIds.length === 0) {
      this.ui.showNotice(CLOUD_OUT_TO_SEA, 4500);
      cloudAt(this.player, -420);
    }
    townIds.forEach((id, i) => {
      this.time.delayedCall(i * 5200, () => camera.fadeOut(300, 0, 0, 0));
      this.time.delayedCall(i * 5200 + 350, () => {
        const homes = buildingsInWorld(id, this.world.built ?? {});
        const middle = (of: (b: WorldBuilding) => number) => ((Math.min(...homes.map(of)) + Math.max(...homes.map(of))) / 2) * TILE_SIZE;
        const at = { x: middle((b) => b.door.x), y: middle((b) => b.door.y) };
        camera.stopFollow();
        camera.setZoom(zoom * CLOUD_ZOOM);
        camera.centerOn(at.x, at.y);
        camera.fadeIn(400, 0, 0, 0);
        this.ui.showNotice(CLOUD_OVER[Math.min(i, CLOUD_OVER.length - 1)].replace('{town}', TOWNS[id].name), 4300);
        cloudAt(at, 260);
        camera.shake(1800, 0.004);
      });
    });
    const over = Math.max(1, townIds.length) * 5200;
    if (townIds.length > 0) this.time.delayedCall(over, () => camera.fadeOut(400, 0, 0, 0));
    this.time.delayedCall(over + 450, () => {
      for (const puff of puffs) {
        this.tweens.killTweensOf(puff);
        puff.destroy();
      }
      if (townIds.length > 0) {
        camera.setZoom(zoom);
        camera.startFollow(this.player, true);
        camera.fadeIn(600, 0, 0, 0);
      }
      this.riding = false;
      done();
    });
  }

  // --- the Blue Lagoon's guardian (story/lagoonGuardian.ts) ---

  /** Puts the giant Sharky in the Lagoon's way out to Copperton, filling it, while the story says it stands there. */
  private placeGuardian(): void {
    if (!guardianStands(this.story)) return;
    const tiles = guardianTiles(this.grid);
    if (tiles.length === 0) return;
    const left = Math.min(...tiles.map((t) => t.x));
    const top = Math.min(...tiles.map((t) => t.y));
    const width = Math.max(...tiles.map((t) => t.x)) - left + 1;
    const height = Math.max(...tiles.map((t) => t.y)) - top + 1;
    const middle = { x: (left + width / 2) * TILE_SIZE, y: (top + height / 2) * TILE_SIZE };
    // Drawn as big as the gap it fills (at least three times a normal creature): a ridiculously powerful creature should look it.
    const image = this.add
      .image(middle.x, middle.y, creatureTextureKey(GUARDIAN.speciesId))
      .setScale(Math.max(3, width, height))
      .setDepth((top + height) * TILE_SIZE);
    this.tweens.add({ targets: image, y: middle.y - 3, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const zone = this.add.zone(left * TILE_SIZE, top * TILE_SIZE, width * TILE_SIZE, height * TILE_SIZE).setOrigin(0);
    this.physics.add.existing(zone, true);
    const collider = this.physics.add.collider(this.player, zone, () => this.onBumpGuardian());
    this.guardian = { image, zone, collider };
  }

  private removeGuardian(): void {
    if (!this.guardian) return;
    this.guardian.collider.destroy();
    this.guardian.zone.destroy();
    this.guardian.image.destroy();
    this.guardian = null;
  }

  /** Walking into the guardian: a battle, as with any wild creature. */
  private onBumpGuardian(): void {
    if (this.inBattle || this.conversation || this.game.loop.time < this.encounterCooldownUntil) return;
    if (this.directionInput.current === null) return;
    const name = getSpecies(GUARDIAN.speciesId).name;
    if (!hasStarter(this.playerState)) {
      this.warn(`A gigantic ${name} blocks the way to Copperton. It doesn't even look at you.`);
      return;
    }
    const index = fighterIndex(this.playerState);
    if (index < 0) {
      this.warn(`A gigantic ${name} (level ${GUARDIAN.level}) blocks the way to Copperton. Your creatures are in no state to try.`);
      return;
    }
    this.inBattle = true;
    this.directionInput.clear();
    this.player.move(null);
    this.ui.setPrompt(null);
    const opponent = guardianCreature();
    const data: BattleSceneData = {
      player: this.playerState.party[index],
      party: this.playerState.party,
      wild: opponent,
      ally: companionAlly(this.story, true),
      canRecruit: !isPartyFull(this.playerState) || playerKennel(this.world) !== null,
      foods: Object.fromEntries(FOOD_IDS.map((f) => [f, countOf(this.world.people[PLAYER_ID].items, f)])),
      bag: this.world.people[PLAYER_ID].items,
      onEnd: (state, foodsUsed, itemsUsed) => this.endGuardianBattle(state, opponent.health, foodsUsed, itemsUsed),
    };
    this.scene.pause();
    this.scene.launch('BattleScene', data);
  }

  /** After a battle with the guardian: caught, it joins the player and the way opens; otherwise it stays put. */
  private endGuardianBattle(state: BattleState, healthAtStart: number, foodsUsed: readonly FoodId[], itemsUsed: readonly ItemId[]): void {
    for (const food of foodsUsed) this.world = usedItem(this.world, food);
    for (const item of itemsUsed) this.world = usedItem(this.world, item);
    this.playerState = { ...this.playerState, party: [...state.party] };
    this.learnFromBattle(state.active, state, healthAtStart - state.wild.health);
    const name = getSpecies(GUARDIAN.speciesId).name;
    if (state.outcome === 'recruited') {
      const caught = asCaught(state.wild);
      if (!isPartyFull(this.playerState)) this.playerState = addToParty(this.playerState, caught);
      else this.world = sendToKennel(this.world, caught) ?? this.world;
      this.story = caughtGuardian(this.story, this.world.day);
      this.removeGuardian();
      this.ui.showNotice(
        isMapOpen(this.story)
          ? `Unbelievable! The giant ${name} ate it and joined you. The way to Copperton is open.`
          : `Unbelievable! The giant ${name} ate it and joined you. The way out of the Lagoon is clear, though the roads beyond are still closed.`,
        8000,
      );
    } else if (state.outcome === 'won') {
      this.ui.showNotice(`The giant ${name} shakes it off and settles back in the way. Nothing gets past it.`, 6000);
    }
    this.directionInput.clear();
    this.encounterCooldownUntil = this.game.loop.time + ENCOUNTER_COOLDOWN_MS;
    this.inBattle = false;
    this.scene.resume();
    this.saveNow();
  }

  // --- police roadblocks (story/roadblocks.ts) ---

  /** Works out which gates keep the player out, from the map as it is now. */
  private findClosedRoads(): void {
    this.closedRoadblocks = [...closedTownRoadblocks(this.grid), ...laterTownRoadblocks(this.grid)];
  }

  /** Draws the roadblocks the story has standing now, and takes down any it doesn't. */
  private syncRoadblocks(): void {
    const standing = roadblocksStanding(this.story, this.closedRoadblocks, this.townHere());
    const wanted = new Set(standing.map((b) => b.id));
    for (const [id, drawn] of this.roadblocks) {
      if (wanted.has(id)) continue;
      drawn.collider.destroy();
      drawn.zone.destroy();
      drawn.picture.destroy();
      this.roadblocks.delete(id);
    }
    for (const block of standing) {
      const drawn = this.roadblocks.get(block.id);
      // (The same barrier can have something new to say as the story moves on.)
      if (drawn) drawn.block = block;
      // A gate shuts behind the player only once they're clear of it, or they could walk back out through the barrier.
      else if (block.keeps === 'out' || this.playerIsThrough(block)) this.placeRoadblock(block);
    }
  }

  /** Whether the player's feet are right through a roadblock's gate, on the town's side (just leaning on its edge counts). */
  private playerIsThrough(block: Roadblock): boolean {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.updateFromGameObject();
    const slack = 0.5;
    const xs = block.tiles.map((t) => t.x);
    const ys = block.tiles.map((t) => t.y);
    switch (block.side) {
      case 'north':
        return body.y >= (Math.max(...ys) + 1) * TILE_SIZE - slack;
      case 'south':
        return body.bottom <= Math.min(...ys) * TILE_SIZE + slack;
      case 'west':
        return body.x >= (Math.max(...xs) + 1) * TILE_SIZE - slack;
      case 'east':
        return body.right <= Math.min(...xs) * TILE_SIZE + slack;
    }
  }

  /**
   * A striped police barrier across a gate. It stops the player from one
   * side only: walking into the town (keeps 'out') or out of it (keeps 'in').
   */
  private placeRoadblock(block: Roadblock): void {
    const left = Math.min(...block.tiles.map((t) => t.x)) * TILE_SIZE;
    const top = Math.min(...block.tiles.map((t) => t.y)) * TILE_SIZE;
    const width = (Math.max(...block.tiles.map((t) => t.x)) + 1) * TILE_SIZE - left;
    const height = (Math.max(...block.tiles.map((t) => t.y)) + 1) * TILE_SIZE - top;
    const picture = this.add.graphics().setDepth(top + height);
    const across = width >= height;
    // Two posts, and a red and white striped board between them.
    picture.fillStyle(0x5c3d24);
    if (across) {
      picture.fillRect(left + 1, top + 3, 3, height - 4).fillRect(left + width - 4, top + 3, 3, height - 4);
      for (let x = left; x < left + width; x += 4) picture.fillStyle(((x - left) / 4) % 2 === 0 ? 0xd03030 : 0xf2f2f2).fillRect(x, top + 5, 4, 5);
    } else {
      picture.fillRect(left + 3, top + 1, width - 6, 3).fillRect(left + 3, top + height - 4, width - 6, 3);
      for (let y = top; y < top + height; y += 4) picture.fillStyle(((y - top) / 4) % 2 === 0 ? 0xd03030 : 0xf2f2f2).fillRect(left + 5, y, 5, 4);
    }
    // A blue light on top, so it reads as police.
    picture.fillStyle(0x3a6fe0).fillCircle(left + width / 2, top + (across ? 4 : height / 2), 2);
    const zone = this.add.zone(left, top, width, height).setOrigin(0);
    this.physics.add.existing(zone, true);
    const body = zone.body as Phaser.Physics.Arcade.StaticBody;
    // Which face stops the player: the one they'd walk into from the side it keeps them off.
    const outside: Record<Side, 'up' | 'down' | 'left' | 'right'> = { north: 'up', south: 'down', west: 'left', east: 'right' };
    const inside: Record<Side, 'up' | 'down' | 'left' | 'right'> = { north: 'down', south: 'up', west: 'right', east: 'left' };
    const face = block.keeps === 'out' ? outside[block.side] : inside[block.side];
    body.checkCollision.up = face === 'up';
    body.checkCollision.down = face === 'down';
    body.checkCollision.left = face === 'left';
    body.checkCollision.right = face === 'right';
    const collider = this.physics.add.collider(this.player, zone, () => this.onBumpRoadblock(block.id));
    this.roadblocks.set(block.id, { block, picture, zone, collider });
  }

  /** Walking into a roadblock: the officer says why not (now and then, not every frame). */
  private onBumpRoadblock(id: string): void {
    const block = this.roadblocks.get(id)?.block;
    if (!block || this.conversation || this.game.loop.time < this.encounterCooldownUntil || this.directionInput.current === null) return;
    this.warn(`A police roadblock. "${block.says}"`);
  }

  // --- the rival (story/rockBottom.ts) ---

  /** Draws the rival here, if they aren't drawn: as the player made them, or a stranger before then. */
  private showRival(at: { x: number; y: number }): void {
    if (this.rivalSprite) return;
    const made = rivalOf(this.story);
    const look = made?.look ?? lookOf(newForm());
    redrawCharacterTextures(this, RIVAL_ID, look);
    this.rivalSprite = new NpcSprite(this, {
      id: RIVAL_ID,
      name: made?.name ?? '???',
      occupation: 'Rival',
      home: at,
      facing: 'down',
      appearance: look,
      dialogue: { firstMeeting: [], returning: [] },
    });
  }

  /**
   * "Do you remember me?": the world pauses and the character screen opens
   * over it for the player to name the rival and pick their gender and
   * clothes. Once made, the rival is saved with the story, takes on their
   * new look, and the rest of the scene plays.
   */
  private openRivalMenu(): void {
    this.openPersonMenu(undefined, (made) => {
      this.story = withRival(this.story, made);
      redrawCharacterTextures(this, RIVAL_ID, made.look);
      this.rivalSprite?.refreshLook();
    });
  }

  /** Opens the character screen over the paused world, for the player to make someone in the story. */
  private openPersonMenu(title: string | undefined, onMade: (made: MadeCharacter) => void): void {
    this.player.move(null);
    this.directionInput.clear();
    this.rivalMenuOpen = true;
    const data: RivalMenuData = {
      ...(title ? { title } : {}),
      rival: (made) => {
        this.rivalMenuOpen = false;
        this.scene.stop('CharacterScene');
        this.directionInput.clear();
        this.scene.resume();
        onMade(made);
        this.saveNow();
        // The rest of the scene, straight away.
        this.storyCheckedAt = -Infinity;
      },
    };
    this.scene.pause();
    this.scene.launch('CharacterScene', data);
    this.scene.bringToTop('CharacterScene');
  }

  /** After their scene, the rival walks off up the street and is gone (until the story brings them back). */
  private sendRivalOff(door: { x: number; y: number }): void {
    const sprite = this.rivalSprite;
    if (!sprite) return;
    const route = findPath(this.grid, sprite.tile, this.walkFrom(door, RIVAL_LEAVES_TILES));
    if (route && route.length > 0) sprite.walk(route);
    this.rivalLeaving = true;
  }

  private walkRivalOff(deltaMs: number): void {
    const sprite = this.rivalSprite;
    if (!this.rivalLeaving || !sprite) return;
    if (sprite.isWalking) sprite.stepAlong(deltaMs, () => false);
    if (sprite.isWalking) return;
    sprite.destroy();
    this.rivalSprite = null;
    this.rivalLeaving = false;
  }

  /**
   * The arrows to the story's goal: a bouncing arrow over each target in
   * view (the person, if they're drawn, else the door), and one at the
   * screen's edge pointing the way to each target out of view.
   */
  private drawObjectiveArrows(): void {
    const g = this.objectiveArrows;
    g.clear();
    if (this.inBattle) return;
    // A subplot has its own arrow, in blue (2026-12-24).
    const subplot = this.subplots.arrowAt;
    if (subplot) this.drawArrowTo(g, subplot, SUBPLOT_ARROW_COLOR);
    // Whoever has one of the player's guards, when they're about (2026-12-25).
    for (const { holderId } of stolenGuards(this.world)) {
      const thief = this.npcs.find((n) => n.definition.id === holderId && n.visible);
      if (thief) this.drawArrowTo(g, { x: thief.x, y: thief.y - 14 }, THIEF_ARROW_COLOR);
    }
    for (const target of this.objective?.targets ?? []) {
      let at: { x: number; y: number };
      if ('tile' in target) at = { x: (target.tile.x + 0.5) * TILE_SIZE, y: target.tile.y * TILE_SIZE };
      else {
        const sprite = target.personId ? this.npcs.find((n) => n.definition.id === target.personId && n.visible) : undefined;
        const door = buildingById(target.buildingId).door;
        at = sprite ? { x: sprite.x, y: sprite.y - 14 } : { x: (door.x + 0.5) * TILE_SIZE, y: door.y * TILE_SIZE - 4 };
      }
      this.drawArrowTo(g, at, OBJECTIVE_ARROW_COLOR);
    }
  }

  /** The arrow to one place: over it if it's in view, otherwise at the edge of the screen, pointing the way. */
  private drawArrowTo(g: Phaser.GameObjects.Graphics, at: { x: number; y: number }, color: number): void {
    const view = this.cameras.main.worldView;
    const bob = Math.sin(this.time.now / 180) * 2;
    const inset = 10;
    // (The controls, day and goal lines cover the top of the screen, so arrows stay below them.)
    const top = view.top + OBJECTIVE_TOP_CLEAR / this.cameras.main.zoom;
    if (at.x > view.left + inset && at.x < view.right - inset && at.y > top + inset && at.y < view.bottom - inset) {
      // Over the target: an arrow pointing down at it.
      this.drawArrow(g, at.x, at.y - 6 + bob, Math.PI / 2, color);
      return;
    }
    // Out of view: at the edge of the screen, pointing toward it from the middle.
    const cx = view.centerX;
    const cy = (top + view.bottom) / 2;
    const angle = Math.atan2(at.y - cy, at.x - cx);
    const halfW = view.width / 2 - inset;
    const halfH = (view.bottom - top) / 2 - inset;
    const scale = Math.min(halfW / Math.abs(Math.cos(angle) || 1e-6), halfH / Math.abs(Math.sin(angle) || 1e-6));
    this.drawArrow(g, cx + Math.cos(angle) * (scale + bob), cy + Math.sin(angle) * (scale + bob), angle, color);
  }

  /** An arrowhead with a dark edge, its tip at (x, y), pointing along `angle`. */
  private drawArrow(g: Phaser.GameObjects.Graphics, x: number, y: number, angle: number, color: number): void {
    const len = 11;
    const half = 4;
    const back = { x: x - Math.cos(angle) * len, y: y - Math.sin(angle) * len };
    const side = { x: -Math.sin(angle) * half, y: Math.cos(angle) * half };
    g.fillStyle(color, 1);
    g.lineStyle(1.5, 0x10141c, 1);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(back.x + side.x, back.y + side.y);
    g.lineTo(back.x - side.x, back.y - side.y);
    g.closePath();
    g.fillPath();
    g.strokePath();
  }

  /** Voss's offer, after his lines: sell him the wreck, or keep it. */
  private askStoryChoice(scene: DownfallScene): void {
    const { choice } = scene;
    const voss = this.npcs.find((npc) => npc.definition.id === choice?.speakerId) ?? null;
    if (!choice) return;
    this.player.move(null);
    this.ui.setPrompt(null);
    this.storyChoiceMarket = scene.marketId;
    this.conversation = {
      kind: 'story-choice',
      npc: voss,
      speaker: voss?.definition.name ?? 'Councillor Voss',
      subtitle: voss ? this.subtitleFor(voss) : '',
      dialogue: new Conversation([choice.prompt], choice.options),
      heals: false,
    };
    this.showCurrentLine();
  }

  /** The player answered Voss: Chapter 1 ends, and the road north leads on to Chapter 2. */
  private onStoryChoice(answer: OfferAnswer): void {
    const marketId = this.storyChoiceMarket;
    if (!marketId) return;
    this.storyChoiceMarket = null;
    const voss = this.npcs.find((npc) => npc.definition.id === OPENING_CAST.politicianId) ?? null;
    const done = answerOffer(this.world, this.story, marketId, answer);
    this.world = done.world;
    this.story = done.story;
    this.refreshStatus();
    this.refreshBuildingLabels();
    this.planTodaysVisits();
    this.saveNow();
    this.conversation = {
      kind: 'talk',
      npc: voss,
      speaker: voss?.definition.name ?? 'Councillor Voss',
      subtitle: voss ? this.subtitleFor(voss) : '',
      dialogue: new Conversation([done.reply, 'Chapter 1 is over: you have lost everything. Chapter 2, Rock Bottom, waits up the road in Crestview.']),
      heals: false,
    };
    this.showCurrentLine();
  }

  /** Stops drawing a townsperson (they carry on in the simulation), keeping what they remember. */
  private stopDrawing(npc: NpcSprite): void {
    this.npcStates.set(npc.definition.id, npc.npcState);
    this.dailyLife.forget(npc);
    this.npcs = this.npcs.filter((other) => other !== npc);
    npc.destroy();
  }

  /** Advances the world simulation, reporting any days that ended. */
  private passTime(ms: number): void {
    const { world, events } = advanceTime(this.world, ms);
    const before = this.world;
    this.world = world;
    this.showConstruction(before, world);
    if (events.length > 0) this.onDaysEnded(events, savingsOf(before, PLAYER_ID));
    // (The gang map keeps up with the days while it's open.)
    if (events.length > 0 && this.mapGangs && this.ui.openPopup === 'map') this.showWorldMap();
  }

  /** A new day: scorched ground due to grow back does (world/groundHealing.ts), never shutting anyone in. */
  private healTheGround(): void {
    if (this.scars.length === 0) return;
    const standing = new Set([this.player, ...this.npcs, ...this.trainers.map((t) => t.sprite)].map((s) => `${Math.floor(s.x / TILE_SIZE)},${Math.floor(s.y / TILE_SIZE)}`));
    for (const wild of this.wildRoamers) standing.add(`${wild.tile.x},${wild.tile.y}`);
    const done = healGround(this.grid, this.scars, this.world.day, (x, y) => standing.has(`${x},${y}`), (tile) => SOLID_TILES.includes(tile));
    this.grid = done.grid;
    this.scars = done.scars;
    for (const { x, y } of done.healed) this.ground.putTileAt(this.grid[y][x], x, y);
  }

  /**
   * Repaired buildings stand whole on the map again: the rubble of a
   * building whose every business is open (none wrecked) turns back to wall.
   */
  private rebuildRepairedWalls(): void {
    const wrecked = new Set<string>();
    const rects = new Map<string, WorldBuilding>();
    for (const market of Object.values(this.world.markets)) {
      let building: WorldBuilding;
      try {
        building = buildingById(market.buildingId);
      } catch {
        continue;
      }
      const key = `${building.x},${building.y}`;
      rects.set(key, building);
      if (market.wrecked) wrecked.add(key);
    }
    // Town Hall, if the story brought it down, stays in ruins until the town has voted again.
    const hall = heldTownHall(this.story);
    if (hall && townHallState(this.story, this.world.day) === 'ruins') wrecked.add(`${hall.x},${hall.y}`);
    else if (hall) rects.set(`${hall.x},${hall.y}`, hall);
    // The towns the cloud went over: homes and empty shops come back one by one.
    for (const building of CLOUD_TOWNS.flatMap((t) => buildingsInWorld(t, this.world.built ?? {}))) {
      const key = `${building.x},${building.y}`;
      if (rects.has(key)) continue;
      rects.set(key, building);
      if (inCloudRuins(this.story, building, this.world.day)) wrecked.add(key);
    }
    const whole = [...rects].filter(([key]) => !wrecked.has(key)).map(([, rect]) => rect);
    const done = rebuildWalls(this.grid, whole);
    if (done.rebuilt.length === 0) return;
    this.grid = done.grid;
    for (const { x, y } of done.rebuilt) this.ground.putTileAt(this.grid[y][x], x, y);
  }

  private onDaysEnded(events: readonly WorldEvent[], savingsBefore: number): void {
    this.badges = tallyEvents(this.badges, events, this.world);
    this.checkBadges();
    this.healTheGround();
    this.rebuildRepairedWalls();
    // The day's wreckings are in the simulation now: the businesses themselves say whether they're wrecked.
    this.wreckedToday.clear();
    this.refreshStatus();
    // Creatures heal a little overnight.
    this.hitman.newDay();
    this.comeAndGo();
    this.refreshNearby(true);
    this.dressTownsfolk();
    this.planTodaysVisits();
    if (this.ui.isNewsOpen) this.showNews();
    else this.ui.showNotice(this.dayNotice(events, savingsBefore));
    const mood = events.find((e) => e.type === 'uprising');
    if (mood) this.ui.showNotice(this.describeEvent(mood), 9000);
    for (const event of events) console.info(`[world] Day ${event.day}:`, this.describeEvent(event), event);
    this.saveNow();
  }

  /**
   * Works out what the gangs will do today and plans it on the street. The
   * simulation is deterministic, so running today ahead gives exactly the
   * events the day will end with.
   */
  private planTodaysVisits(): void {
    const today = endDay(this.world).events;
    this.comingVisits = planVisits(this.world, today);
    this.gangVisits.setDay(this.comingVisits, this.world.msIntoDay / DAY_LENGTH_MS, this.world.day);
  }

  /**
   * People who have left town walk out through its gate and vanish;
   * newcomers appear at the gate and walk in to start their lives.
   */
  private comeAndGo(): void {
    const authored = new Set(NPCS.map((def) => def.id));
    for (const npc of [...this.npcs]) {
      const { id } = npc.definition;
      if (this.world.people[id]) continue;
      const gone = () => {
        this.dailyLife.forget(npc);
        this.npcs = this.npcs.filter((other) => other !== npc);
        npc.destroy();
      };
      const departed = this.world.departed[id];
      const town = departed?.fate === 'left' ? departed.townId : undefined;
      // The killed simply vanish; those who moved away walk out of town.
      if (authored.has(id) || !town) gone();
      else this.dailyLife.sendAway(npc, gateOf(town), gone);
    }
    // Newcomers near the player walk in through their town's gate.
    const shown = new Set(this.npcs.map((npc) => npc.definition.id));
    const yesterday = new Set(Object.keys(this.previousPeople));
    const nearby = peopleToShow(this.world, this.playerTile(), shown, authored);
    this.draw(
      nearby.filter((id) => !yesterday.has(id)),
      (id) => gateOf(this.world.people[id].townId),
    );
    this.previousPeople = this.world.people;
  }

  /**
   * Each business building's roof and front (see entities/buildingArt.ts), drawn once and
   * redrawn only when what it is changes: a new kind of business, or a building destroyed.
   */
  private refreshBuildingArt(): void {
    const marketAt = new Map(Object.values(this.world.markets).map((m) => [m.buildingId, m] as const));
    const ruinedHall = townHallState(this.story, this.world.day) === 'ruins' ? heldTownHall(this.story)?.id : undefined;
    const isWall = (x: number, y: number) => this.grid[y]?.[x] === TILE.WALL;
    const seen = new Set<string>();
    for (const townId of Object.keys(TOWNS)) {
      for (const building of buildingsInWorld(townId, this.world.built ?? {})) {
        if (building.kind === 'council' || building.floor !== undefined) continue;
        if (building.kind === 'home') {
          seen.add(building.id);
          this.drawHome({ ...building, floors: floorsOf(building.id, this.world.built ?? {}) }, isWall, this.wreckedToday.has(building.id) || inCloudRuins(this.story, building, this.world.day));
          continue;
        }
        const market = marketAt.get(building.id);
        const roof: RoofKind | null = market ? market.kind : building.kind === 'storefront' ? 'empty' : building.kind === 'arena' ? 'arena' : building.kind === 'municipal' ? 'municipal' : null;
        if (!roof) continue;
        seen.add(building.id);
        const wrecked = !!market?.wrecked || this.wreckedToday.has(building.id) || building.id === ruinedHall || (!market && inCloudRuins(this.story, building, this.world.day));
        const floors = floorsOf(building.id, this.world.built ?? {});
        if (roof === 'arena' && !wrecked && this.drawColosseum(building, isWall)) continue;
        const rects = (wrecked ? wreckedBuildingArt : buildingArt)(building, isWall, ROOF_COLOURS[roof], { ...roofLook(roof), floors });
        const key = rects.length === 0 ? 'gone' : `${roof}:${floors}${wrecked ? ':wrecked' : ''}`;
        const previous = this.buildingArt.get(building.id);
        if (previous?.key === key) continue;
        previous?.graphics.destroy();
        const graphics = this.add.graphics().setDepth(0.5);
        for (const r of rects) graphics.fillStyle(r.colour).fillRect(r.x, r.y, r.width, r.height);
        this.buildingArt.set(building.id, { key, graphics });
      }
    }
    for (const [id, art] of this.buildingArt) {
      if (seen.has(id)) continue;
      art.graphics.destroy();
      this.buildingArt.delete(id);
    }
  }

  /**
   * A home's roof, walls and door (see entities/homeArt.ts). Homes that look alike share one picture, drawn the first
   * time it's needed; one that's damaged or ruined is drawn by itself, without the walls it has lost.
   */
  private drawHome(building: (typeof WORLD_BUILDINGS)[number] & { floors: number }, isWall: (x: number, y: number) => boolean, ruined: boolean): void {
    const { x, y, width, height, door } = building;
    const isDoor = (tx: number, ty: number) => tx === door.x && ty === door.y;
    let gaps = '';
    let standing = false;
    for (let ty = y; ty < y + height; ty++) {
      for (let tx = x; tx < x + width; tx++) {
        if (isWall(tx, ty)) standing = true;
        else if (!isDoor(tx, ty)) gaps += `${tx - x},${ty - y};`;
      }
    }
    const whole = !gaps && !ruined;
    const key = !standing ? 'gone' : whole ? homeArtKey(building) : `${ruined ? 'ruined' : 'damaged'}:${building.floors}:${gaps}`;
    const previous = this.buildingArt.get(building.id);
    if (previous?.key === key) return;
    previous?.graphics.destroy();
    if (whole) {
      if (!this.textures.exists(key)) {
        const drawing = this.make.graphics({}, false);
        for (const r of homeArt(building)) drawing.fillStyle(r.colour).fillRect(r.x, r.y, r.width, r.height);
        drawing.generateTexture(key, width * TILE_SIZE, height * TILE_SIZE).destroy();
      }
      this.buildingArt.set(building.id, { key, graphics: this.add.image(x * TILE_SIZE, y * TILE_SIZE, key).setOrigin(0).setDepth(0.5) });
      return;
    }
    const graphics = this.add.graphics({ x: x * TILE_SIZE, y: y * TILE_SIZE }).setDepth(0.5);
    const art = onlyStanding(building, (ruined ? ruinedHomeArt : homeArt)(building), (tx, ty) => isWall(x + tx, y + ty));
    for (const r of art) graphics.fillStyle(r.colour).fillRect(r.x, r.y, r.width, r.height);
    this.buildingArt.set(building.id, { key, graphics });
  }

  /** The Colosseum's arches, drawn once as a picture (there are a great many of them). False if any of its walls are down: then it's drawn like any other building. */
  private drawColosseum(building: (typeof WORLD_BUILDINGS)[number], isWall: (x: number, y: number) => boolean): boolean {
    const { x, y, width, height, door } = building;
    for (let ty = y; ty < y + height; ty++) for (let tx = x; tx < x + width; tx++) if (!isWall(tx, ty) && (tx !== door.x || ty !== door.y)) return false;
    const previous = this.buildingArt.get(building.id);
    if (previous?.key === 'colosseum') return true;
    previous?.graphics.destroy();
    if (!this.textures.exists('colosseum')) {
      const drawing = this.make.graphics({}, false);
      for (const r of colosseumArt(building, door)) drawing.fillStyle(r.colour).fillRect(r.x - x * TILE_SIZE, r.y - y * TILE_SIZE, r.width, r.height);
      drawing.generateTexture('colosseum', width * TILE_SIZE, height * TILE_SIZE).destroy();
    }
    this.buildingArt.set(building.id, { key: 'colosseum', graphics: this.add.image(x * TILE_SIZE, y * TILE_SIZE, 'colosseum').setOrigin(0).setDepth(0.5) });
    return true;
  }

  /** Lays out what recent events have left in the nearest town's streets, and clears up what's gone. */
  private refreshTraces(): void {
    const wanted = tracesIn(this.world, this.nearestTown());
    const key = wanted.map((t) => `${t.id}:${t.look}`).join('|');
    if (key === this.tracesKey) return;
    this.tracesKey = key;
    for (const { art } of this.traces) art.destroy();
    const taken = new Set<string>();
    this.traces = wanted.flatMap((trace) => {
      const { door } = buildingById(trace.buildingId);
      // (Out in front, whichever way the door faces.)
      const below = this.grid[door.y + 1]?.[door.x];
      const front = below === undefined || SOLID_TILES.includes(below) ? -1 : 1;
      const tile = TRACE_SPOTS.map(([dx, dy]) => ({ x: door.x + dx, y: door.y + dy * front })).find((t) => {
        const ground = this.grid[t.y]?.[t.x];
        return ground !== undefined && !SOLID_TILES.includes(ground) && !taken.has(`${t.x},${t.y}`);
      });
      if (!tile) return [];
      taken.add(`${tile.x},${tile.y}`);
      return [{ trace, tile, art: drawTrace(this, trace, (tile.x + 0.5) * TILE_SIZE, (tile.y + 0.5) * TILE_SIZE) }];
    });
  }

  /** Something lying in the street by the player's feet. */
  private traceHere(): Trace | null {
    const here = this.playerTile();
    const near = this.traces.map((t) => ({ t, far: Math.hypot(t.tile.x - here.x, t.tile.y - here.y) })).filter(({ far }) => far <= LOOK_WITHIN_TILES).sort((a, b) => a.far - b.far)[0];
    return near?.t.trace ?? null;
  }

  /** Two people near the player pass something on (npc/gossip.ts), now and then. */
  private passGossipOn(): void {
    if (this.time.now < this.nextGossipAt) return;
    this.nextGossipAt = this.time.now + GOSSIP_RETRY_MS;
    if (this.subplots.isSpeaking || SpeechBubble.isAnyInView(this)) return;
    const view = this.cameras.main.worldView;
    const about = this.npcs.filter((n) => n.visible && !n.isIndoors && this.world.people[n.definition.id] && !NPCS.some((d) => d.id === n.definition.id) && view.contains(n.x, n.y) && !this.gangVisits.isBusy(n) && !this.storyStaging.isBusy(n) && !this.subplots.isInvolved(n));
    const town = this.nearestTown();
    const hints = hintsIn(this.world, town, this.world.msIntoDay / DAY_LENGTH_MS, this.comingVisits);
    for (const teller of about) {
      const listener = about.find((n) => n !== teller && Math.hypot(n.x - teller.x, n.y - teller.y) <= GOSSIP_REACH * TILE_SIZE);
      const hint = listener && gossipFrom(teller.definition.id, hints, this.heard);
      if (!listener || !hint) continue;
      this.heard.add(hint.id);
      this.countForBadge('overheard');
      this.nextGossipAt = this.time.now + GOSSIP_EVERY_MS * (0.8 + Math.random() * 0.6);
      new SpeechBubble(this, teller, hint.text, GOSSIP_LINE_MS);
      this.time.delayedCall(GOSSIP_LINE_MS + 200, () => {
        if (listener.active && listener.visible && !listener.isIndoors) new SpeechBubble(this, listener, Phaser.Utils.Array.GetRandom([...REACTIONS]), 2200);
      });
      return;
    }
  }

  /** Every guard stands beside its business's door, lying down if it's been knocked out. */
  private refreshGuards(): void {
    const seen = new Set<string>();
    for (const market of Object.values(this.world.markets)) {
      if (!market.guard) continue;
      const { door } = buildingById(market.buildingId);
      const spot = [[2, 1], [-2, 1], [1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0]].map(([dx, dy]) => ({ x: door.x + dx, y: door.y + dy })).find((t) => this.grid[t.y]?.[t.x] !== undefined && !SOLID_TILES.includes(this.grid[t.y][t.x]));
      if (!spot) continue;
      seen.add(market.id);
      const at = { x: (spot.x + 0.5) * TILE_SIZE, y: (spot.y + 0.5) * TILE_SIZE };
      const texture = creatureTextureKey(market.guard.speciesId);
      let image = this.guardImages.get(market.id);
      if (!image) this.guardImages.set(market.id, (image = this.add.image(at.x, at.y, texture)));
      image.setTexture(texture).setPosition(at.x, at.y).setDepth(at.y).setAngle(market.guard.health > 0 ? 0 : 90).setVisible(!market.wrecked);
    }
    for (const [id, image] of this.guardImages) {
      if (seen.has(id)) continue;
      image.destroy();
      this.guardImages.delete(id);
    }
  }

  /** A name written on each building for what it is (see buildingLabels.ts), kept in step with the businesses. */
  private refreshBuildingLabels(): void {
    this.refreshBuildingArt();
    this.refreshGuards();
    this.refreshTraces();
    const marketAt = new Map(Object.values(this.world.markets).map((m) => [m.buildingId, m] as const));
    const seen = new Set<string>();
    for (const townId of Object.keys(TOWNS)) {
      for (const building of buildingsInWorld(townId, this.world.built ?? {})) {
        // (Only the ground floor of a high-rise has a sign for now.)
        if (building.floor !== undefined) continue;
        const market = marketAt.get(building.id);
        const floors = floorsOf(building.id, this.world.built ?? {});
        const sign = buildingSign(building, market) ?? (building.kind === 'home' && floors > 1 ? { sign: 'HOMES' } : null);
        if (!sign) continue;
        seen.add(building.id);
        let label = this.buildingLabels.get(building.id);
        if (!label) {
          label = this.add
            .text(building.door.x * TILE_SIZE + TILE_SIZE / 2, building.door.y * TILE_SIZE - 2, signWithFloors(sign.sign, floors), {
              fontFamily: GAME_FONT,
              fontSize: '8px',
              fontStyle: 'bold',
              stroke: '#000000',
              strokeThickness: 2,
            })
            .setOrigin(0.5, 1)
            .setDepth(900);
          this.buildingLabels.set(building.id, label);
        }
        const wrecked = !!market?.wrecked || this.wreckedToday.has(building.id);
        const text = `${signWithFloors(sign.sign, floors)}${wrecked ? ' · WRECKED' : market?.dispute ? ` · ${market.dispute.kind.toUpperCase()}` : ''}`;
        if (label.text !== text) label.setText(text);
        label.setColor(wrecked || market?.dispute ? '#ff6b5e' : isPlayersBuilding(market) ? '#f2c94c' : '#ffffff');
      }
    }
    for (const [id, label] of this.buildingLabels) {
      if (seen.has(id)) continue;
      label.destroy();
      this.buildingLabels.delete(id);
    }
  }

  /** Changes townsfolk's clothes when their role has changed (say, someone has joined a gang). */
  private dressTownsfolk(): void {
    this.refreshBuildingLabels();
    for (const npc of this.npcs) {
      const { id } = npc.definition;
      const person = this.world.people[id];
      if (!person || NPCS.some((def) => def.id === id)) continue;
      const look = appearanceFor(id, person);
      const key = JSON.stringify(look);
      if (this.looks.get(id) === key) continue;
      if (this.looks.has(id)) {
        redrawCharacterTextures(this, id, look);
        npc.refreshLook();
      }
      this.looks.set(id, key);
    }
  }

  /**
   * What the morning notice says: news of the player's own job if there
   * was any (say, they were let go), or else how their money went.
   */
  private dayNotice(events: readonly WorldEvent[], savingsBefore: number): string {
    // Whatever else happened, the player hears about their guards.
    const guards = events.filter((e) => (e.type === 'guard-fight' && isPlayer(e.ownerId) && !e.inPerson) || e.type === 'stolen-guard');
    const worst = guards.find((e) => e.type === 'guard-fight' && e.winner === 'gang') ?? guards.at(-1);
    const more = guards.length > 1 ? ` (And ${guards.length - 1} more: press N.)` : '';
    return `${this.dayNews(events, savingsBefore)}${worst ? ` ${this.describeEvent(worst)}${more}` : ''}`;
  }

  private dayNews(events: readonly WorldEvent[], savingsBefore: number): string {
    const elected = events.find((e) => e.type === 'presidential-election');
    if (elected) return `Day ${this.world.day} begins. ${presidentialNews(this.world, elected)}`;
    const aboutYou = events
      .filter(
        (e) =>
          (e.type === 'job' && e.workerId === PLAYER_ID) ||
          (e.type === 'kicked-out' && e.ownerId === PLAYER_ID) ||
          (e.type === 'assassination' && [e.ownerId, e.hirerId].includes(PLAYER_ID)) ||
          (e.type === 'gang-coup' && (e.ownerId === PLAYER_ID || e.bossId === PLAYER_ID)) ||
          (e.type === 'gang-vote' && e.tally.some((t) => t.id === PLAYER_ID)) ||
          (e.type === 'gang-war' && concernsPlayer(this.world, e)) ||
          (e.type === 'gang-disbanded' && e.memberIds.includes(PLAYER_ID)) ||
          (e.type === 'business-loan' && e.ownerId === PLAYER_ID && e.act !== 'paid') ||
          // A tenant closed in a building the player owns: it stands empty now.
          (e.type === 'shop-closed' && e.buildingId !== undefined && this.world.property[e.buildingId]?.ownerId === PLAYER_ID),
      )
      .at(-1);
    if (aboutYou?.type === 'shop-closed' && aboutYou.buildingId !== undefined) {
      const empty = emptyLabelOf(buildingById(aboutYou.buildingId).kind).toLowerCase();
      return `Day ${this.world.day} begins. ${this.describeEvent(aboutYou)} Your ${empty} is empty now (B, then Your buildings).`;
    }
    if (aboutYou?.type === 'gang-war') {
      const lost = (aboutYou.wrecked ?? []).filter((id) => this.world.markets[id]?.ownerId === PLAYER_ID).length;
      const yours = lost > 0 ? ` ${lost === 1 ? 'One of them was' : `${lost} of them were`} yours.` : '';
      return `Day ${this.world.day} begins. ${this.describeEvent(aboutYou)}${yours}${warConcerns(this.world) ? ' (K, then O.)' : ''}`;
    }
    if (aboutYou) return `Day ${this.world.day} begins. ${this.describeEvent(aboutYou)}`;
    const savings = savingsOf(this.world, PLAYER_ID);
    const change = savings - savingsBefore;
    const coins = `${savings} ${savings === 1 ? 'coin' : 'coins'}`;
    const cuts = events.reduce((sum, e) => sum + (e.type === 'dividend' && e.ownerId === PLAYER_ID ? e.amount : 0), 0);
    const loanPaid = events.reduce((sum, e) => sum + (e.type === 'business-loan' && e.ownerId === PLAYER_ID && e.act === 'paid' ? e.amount : 0), 0);
    const fromCuts = (cuts > 0 ? `, ${cuts} from your shares` : '') + (loanPaid > 0 ? `, ${loanPaid} paid to the bank` : '');
    const offer = events.filter((e) => e.type === 'sale-offer' && e.ownerId === PLAYER_ID).at(-1);
    const forBuilding = events.filter((e) => e.type === 'building-offer' && e.ownerId === PLAYER_ID).at(-1);
    const bargain = events.filter((e) => e.type === 'bargain-offered').at(-1);
    const offerNote = bargain
      ? ` ${this.describeEvent(bargain)} (G, then Distressed businesses.)`
      : offer
      ? ` ${this.describeEvent(offer)} (B, then S, to sell.)`
      : forBuilding
        ? ` ${this.describeEvent(forBuilding)} (B, then L, to sell.)`
        : ' Press N for town news.';
    return `Day ${this.world.day} begins. You have ${coins} (${change >= 0 ? '+' : ''}${change}${fromCuts}).${offerNote}`;
  }

  /** Shows the day, the player's money and their work in the corner. */
  private refreshStatus(): void {
    const job = workplaceOf(this.world, PLAYER_ID);
    const wage = job?.workers.find((w) => w.personId === PLAYER_ID)?.wage;
    const work = occupationFor(PLAYER_ID, this.world) + (wage !== undefined ? `, ${wage} a day` : '');
    const notoriety = this.world.people[PLAYER_ID]?.notoriety ?? 0;
    const holdings = portfolioOf(this.world);
    const invested = holdings.owned.length + holdings.shares.length > 0 || holdings.loans.length > 0;
    const hit = playersJob(this.world);
    const target = hit && this.world.people[hit.targetId] ? ` · to see: ${this.world.people[hit.targetId].name}, by day ${hit.dueDay}` : '';
    const partner = invested ? ` · ${holdings.dailyCashFlow >= 0 ? '+' : ''}${holdings.dailyCashFlow} a day (B)` : '';
    this.ui.setStatus(`Day ${this.world.day} · ${savingsOf(this.world, PLAYER_ID)} coins · ${work}${partner}${notoriety > 0 ? ` · notoriety ${notoriety}` : ''}${target}`);
  }

  private describeEvent(event: WorldEvent): string {
    const text = describeWorldEvent(event, (id) => this.shortNameOf(id));
    return text[0].toUpperCase() + text.slice(1);
  }

  /** What the news calls a person: e.g. "Marta", or "Councillor Voss" (and the player, "you"). */
  private shortNameOf(id: string): string {
    if (isPlayer(id)) return 'you';
    const person = this.world.people[id];
    if (person) return knownAs(person);
    // Someone who has left town: the news still knows them by their first name.
    return this.world.departed[id]?.name.split(' ')[0] ?? id;
  }

  /** Opens (or refreshes) the town news panel with the latest events, newest first. */
  private showNews(): void {
    if (this.newsPage === 'paper') {
      this.ui.showPaper(paperFor(this.world, this.nearestTown(), this.world.msIntoDay / DAY_LENGTH_MS));
      return;
    }
    // The player's own news first, then the nearest town's, then anyone's.
    const town = this.nearestTown();
    const nearness = (e: WorldEvent) => {
      if (JSON.stringify(e).includes(`"${PLAYER_ID}"`)) return 0;
      const market = e.marketId ? this.world.markets[e.marketId] : undefined;
      const place = 'townId' in e && e.townId ? e.townId : market ? townOfBuilding(market.buildingId) : null;
      return place === town ? 1 : 2;
    };
    const recent = this.world.events.filter(isNewsworthy).reverse().map((e) => ({ e, near: nearness(e) })).sort((a, b) => a.near - b.near).slice(0, NEWS_ENTRIES).map(({ e }) => e);
    this.ui.showNews(
      this.world.day,
      recent.map((event) => `Day ${event.day} · ${this.describeEvent(event)}`),
    );
  }

  /** Draws the world as it is now (blast damage, new streets and all), one pixel a tile, and shows it with the player on it. */
  private showWorldMap(): void {
    // (Nothing in the hidden strip under the south sea is on any map.)
    const height = UNDERGROUND.y - 14;
    const width = this.grid[0].length;
    const key = 'world-map';
    if (this.textures.exists(key)) this.textures.remove(key);
    const canvas = this.textures.createCanvas(key, width, height);
    if (!canvas) return;
    const image = canvas.context.createImageData(width, height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const color = MAP_COLORS[this.grid[y][x]] ?? 0x000000;
        const i = (y * width + x) * 4;
        image.data[i] = (color >> 16) & 0xff;
        image.data[i + 1] = (color >> 8) & 0xff;
        image.data[i + 2] = color & 0xff;
        image.data[i + 3] = 255;
      }
    }
    canvas.context.putImageData(image, 0, 0);
    canvas.refresh();
    const here = this.playerTile();
    const towns = WORLD_LAYOUT.filter((piece) => TOWNS[piece.id]).map((piece) => ({
      id: piece.id,
      x: piece.at.x + piece.rows[0].length / 2,
      y: piece.at.y + piece.rows.length / 2,
      name: TOWNS[piece.id].name,
      inside: here.x >= piece.at.x && here.x < piece.at.x + piece.rows[0].length && here.y >= piece.at.y && here.y < piece.at.y + piece.rows.length,
    }));
    const town = towns.find((t) => t.inside);
    // In the city, the borough too.
    const corner = WORLD_LAYOUT.find((piece) => piece.id === town?.id)?.at ?? { x: 0, y: 0 };
    const borough = TOWNS[town?.id ?? '']?.boroughs?.find((b) => {
      const [x, y] = [here.x - corner.x - b.x, here.y - corner.y - b.y];
      return x >= 0 && x < b.width && y >= 0 && y < b.height;
    });
    const where = town && borough ? `${borough.name}, ${town.name}` : town?.name;
    // The town picked on the map (arrow keys move it); the player's own town to begin with.
    const holdings = Object.values(this.world.markets)
      .filter((m) => m.ownerId === PLAYER_ID || m.partners?.[PLAYER_ID])
      .map((m) => buildingById(m.buildingId).door);
    // Every business (and empty storefront) as a coloured dot. Homes aren't shown.
    const marketAt = new Map(Object.values(this.world.markets).map((m) => [m.buildingId, m] as const));
    // With a colour family picked (F), only that family's businesses are drawn.
    const shownColour = this.mapFamily ? MAP_FAMILIES[this.mapFamily].colour : null;
    const businesses = Object.keys(TOWNS).flatMap((townId) =>
      buildingsInWorld(townId, this.world.built ?? {}).flatMap((b) => {
        const market = marketAt.get(b.id);
        const colour = buildingColour(b, market);
        if (colour === null || (shownColour !== null && colour !== shownColour)) return [];
        return [{ x: b.door.x, y: b.door.y, colour, owned: isPlayersBuilding(market) }];
      }),
    );
    if (this.mapGangs) {
      const view = gangMap(this.world);
      // (Only the towns with something going on are named, so the colours can be seen.)
      const shown = towns.filter((t) => view.named.includes(t.id));
      const others = towns.filter((t) => !view.named.includes(t.id)).map((t) => ({ ...t, name: '' }));
      const all = [...shown, ...others];
      this.ui.showMap(key, { width, height }, 'World map · Gangs', all, here, [], [], [], null, all.map((t) => view.panels[t.id] ?? { heading: TOWNS[t.id].name, lines: ['Nobody left to squeeze.'] }), view);
      return;
    }
    this.ui.showMap(
      key,
      { width, height },
      `World map · ${where ? `You're in ${where}` : "You're on the road"}`,
      towns,
      here,
      holdings,
      businesses,
      mapLegend(),
      shownColour,
      towns.map((t) => townPanel(this.world, t.id, t.name, t.inside)),
    );
  }

  /** F on the world map: show every colour family in turn, then all of them again. */
  private cycleMapFamily(): void {
    const families = Object.keys(MAP_FAMILIES) as MapFamily[];
    const i = this.mapFamily === null ? -1 : families.indexOf(this.mapFamily);
    this.mapFamily = i + 1 < families.length ? families[i + 1] : null;
    this.showWorldMap();
  }

  /** The player's businesses, shares and loans, and what needs looking at. */
  private showCreatures(note?: string): void {
    const town = this.townHere();
    const { summary, sections, footer } = creaturePanel(this.world, town, this.creatureView, this.fetchPage, this.pitStake, this.vetFrom());
    // (A notice would sit hidden behind the panel, so what just happened goes at the top.)
    this.ui.showCreatures(note ? [note, ...summary] : summary, sections, footer);
  }

  /**
   * A key in the creatures panel. On the main page: V vet, G the
   * creature store's goods, S and P the store's pages for creatures. On
   * those pages the number keys sell or buy a creature, and S or P goes back.
   */
  private onCreatureKey(code: string): void {
    const slot = DIGIT_KEY_CODES.indexOf(code);
    // The fight night page: number keys back a fighter, E fights, F goes back.
    if (this.creatureView === 'fights') {
      if (PIT_KEYS.has(code)) {
        this.creatureView = 'main';
        return this.showCreatures();
      }
      if (ENTER_FIGHT_KEYS.has(code)) return this.startPitFight();
      if (STAKE_UP_KEYS.has(code) || STAKE_DOWN_KEYS.has(code)) {
        this.pitStake = adjustStake(this.pitStake, STAKE_UP_KEYS.has(code) ? BET_STEP : -BET_STEP, savingsOf(this.world, PLAYER_ID));
        return this.showCreatures();
      }
      const pick = fighterForKey(slot);
      if (pick) this.betOnBout(pick.bout, pick.side);
      return;
    }
    // The kennel's pages: send party creatures there, or fetch boarded ones back (from anywhere).
    if (this.creatureView === 'kennel' || this.creatureView === 'fetch') {
      const fetching = this.creatureView === 'fetch';
      if (KENNEL_KEYS.has(code) && !fetching) this.creatureView = 'main';
      else if (FETCH_KEYS.has(code)) {
        this.creatureView = fetching ? 'kennel' : 'fetch';
        this.fetchPage = 0;
      } else if (NEXT_PAGE_KEYS.has(code) && fetching) {
        const pages = Math.max(1, Math.ceil(boardedCreatures(this.world).length / FETCH_PAGE_SIZE));
        this.fetchPage = (this.fetchPage + 1) % pages;
      } else if (slot >= 0) {
        const result = fetching ? fetchCreature(this.world, this.fetchPage * FETCH_PAGE_SIZE + slot) : boardCreature(this.world, slot);
        return this.tradeCreature(result.world, result.outcome.done, kennelReply(result.outcome, fetching));
      } else return;
      return this.showCreatures();
    }
    if (this.creatureView === 'main') {
      // After L: the next number makes that creature the lead (the first to fight).
      if (this.leadPick) {
        this.leadPick = false;
        if (LEAD_KEYS.has(code)) return this.showCreatures('Cancelled.');
        if (slot >= 0 && slot < this.playerState.party.length) return this.makeLead(slot);
        return this.showCreatures();
      }
      if (LEAD_KEYS.has(code)) {
        this.leadPick = true;
        return this.showCreatures('Press the number of the creature to lead the next fight (L again to cancel).');
      }
      if (KENNEL_KEYS.has(code)) {
        this.creatureView = 'kennel';
        return this.showCreatures();
      }
      if (PIT_KEYS.has(code)) {
        const town = this.townHere();
        if (!pitIn(this.world, town)) return this.showCreatures(town ? 'This town has no fighting pit.' : 'There is no pit out here.');
        this.creatureView = 'fights';
        return this.showCreatures();
      }
      if (VET_KEYS.has(code)) this.goToVet();
      else if (GOODS_KEYS.has(code)) {
        const town = this.townHere();
        if (!town || !storeIn(this.world, town)) return this.showCreatures(town ? 'This town has no creature store yet.' : 'There is no creature store out here.');
        this.ui.hidePopup();
        this.openShop('store');
      }
      else if (SELL_CREATURE_KEYS.has(code) || BUY_CREATURE_KEYS.has(code)) {
        const town = this.townHere();
        if (!town || !storeIn(this.world, town)) return this.showCreatures(town ? 'This town has no creature store yet.' : 'There is no creature store out here.');
        this.creatureView = SELL_CREATURE_KEYS.has(code) ? 'sell' : 'buy';
        this.showCreatures();
      }
      return;
    }
    if ((this.creatureView === 'sell' ? SELL_CREATURE_KEYS : BUY_CREATURE_KEYS).has(code)) {
      this.creatureView = 'main';
      this.showCreatures();
    } else if (slot >= 0 && this.creatureView === 'sell') {
      const result = sellToStore(this.world, this.townHere(), slot);
      this.tradeCreature(result.world, result.outcome.done, sellReply(result.outcome));
    } else if (slot >= 0) {
      const result = buyFromStore(this.world, this.townHere(), slot);
      this.tradeCreature(result.world, result.outcome.done, buyCreatureReply(result.outcome));
    }
  }

  /** What a pit is called on its banner: its owner's pit ("Knuckles' Pit"), or the town's. */
  private pitName(pitId: string): string {
    const owner = this.world.people[this.world.markets[pitId].ownerId];
    if (owner && this.world.markets[pitId].ownerId !== PLAYER_ID) {
      const first = knownAs(owner).split(' ')[0];
      return `${first}${first.endsWith('s') ? "'" : "'s"} Pit`;
    }
    const town = TOWNS[townOfBuilding(this.world.markets[pitId].buildingId)];
    return `${town?.name ?? 'The'} Pit`;
  }

  /** A creature business's service, picked at its door: its page of the creatures panel (or the vet's healing, at once). */
  private useDoorService(service: DoorService): void {
    this.player.move(null);
    this.ui.setPrompt(null);
    this.leadPick = false;
    if (service === 'heal') {
      this.creatureView = 'main';
      this.goToVet();
      return;
    }
    if (service === 'shop') return this.openShop('store');
    if (service === 'pit-shop') return this.openShop('pit');
    const views: Record<Exclude<DoorService, 'heal' | 'shop' | 'pit-shop'>, CreaturePanelView> = { 'buy-creature': 'buy', 'sell-creature': 'sell', kennel: 'kennel', fights: 'fights' };
    this.creatureView = views[service];
    this.fetchPage = 0;
    this.showCreatures();
  }

  /** Moves the party creature at `slot` to the front: it's the first to fight. The rest keep their order. */
  private makeLead(slot: number): void {
    const party = this.playerState.party;
    const lead = party[slot];
    this.playerState = { ...this.playerState, party: [lead, ...party.filter((_, i) => i !== slot)] };
    this.saveNow();
    this.showCreatures(`${getSpecies(lead.speciesId).name} will lead the next fight.`);
  }

  /** Backs fighter `side` in bout `bout` of tonight's card at this town's pit (see playerPit.ts). */
  private betOnBout(bout: number, side: 'a' | 'b'): void {
    const pitId = pitIn(this.world, this.townHere());
    if (!pitId) return this.showCreatures(pitReply('no-pit'));
    const result = placeBet(this.world, pitId, bout, side, this.pitStake);
    if (result.outcome.done) {
      this.world = result.world;
      this.afterPlayerAction();
    }
    this.showCreatures(betReply(result.outcome));
  }

  /**
   * The player fights at this town's pit: their whole team against a
   * challenger's whole team (the user, 2026-12-22), on the battle screen, led
   * by the first of theirs on its feet (see makeLead). The fees and the
   * winnings are settled when it ends (see settleChallenge in playerPit.ts).
   */
  private startPitFight(): void {
    const pitId = pitIn(this.world, this.townHere());
    if (!pitId) return this.showCreatures(pitReply('no-pit'));
    const party = this.playerState.party;
    const lead = party.findIndex((c) => !isKnockedOut(c));
    if (lead < 0) return this.showCreatures(pitReply('no-creature'));
    const found = challengeFor(this.world, pitId, party);
    if (!found.done) return this.showCreatures(pitReply(found.reason));
    const challenge = found.challenge;
    const foes = challenge.challenger.team.map((m) => m.creature);
    const foesHealth = foes.reduce((sum, c) => sum + c.health, 0);
    const partyHealth = party.reduce((sum, c) => sum + Math.max(0, c.health), 0);
    const pitBuildingId = this.world.markets[pitId].buildingId;
    const challengerName = this.shortNameOf(challenge.challenger.personId);
    this.ui.hidePopup();
    this.inBattle = true;
    this.directionInput.clear();
    this.player.move(null);
    this.ui.setPrompt(null);
    this.ui.hideChoices();
    this.ui.hideDialogue();
    const data: BattleSceneData = {
      player: party[lead],
      party,
      wild: foes[0],
      foes,
      trainer: true,
      canRecruit: false,
      foods: {},
      bag: this.world.people[PLAYER_ID].items,
      ownerName: challengerName,
      stake: challenge.fee * 2,
      arena: this.pitName(pitId),
      onEnd: (state, _foods, itemsUsed) => {
        for (const item of itemsUsed) this.world = usedItem(this.world, item);
        // Chapter 2: the first win in Crestview's pit brings the rival (story/rockBottom.ts).
        this.story = notePitWin(this.story, this.townHere(), state.outcome, pitBuildingId);
        const foesAfter = state.foes.map((c, i) => (i === state.foeActive ? state.wild : c));
        const partyAfter = state.party.map((c, i) => (i === state.active ? state.player : c));
        const settled = settleChallenge(this.world, challenge, {
          outcome: state.outcome,
          challengerTeam: foesAfter,
          playerHealthTaken: partyHealth - partyAfter.reduce((sum, c) => sum + Math.max(0, c.health), 0),
        });
        this.world = settled.world;
        if (state.outcome === 'won') this.badges = tally(this.badges, 'pitWins');
        this.playerState = { ...this.playerState, party: partyAfter };
        // The creature fighting at the end learns from all the health the player's team took.
        this.learnFromBattle(state.active, { ...state, party: partyAfter }, foesHealth - foesAfter.reduce((sum, c) => sum + Math.max(0, c.health), 0));
        this.directionInput.clear();
        this.encounterCooldownUntil = this.game.loop.time + ENCOUNTER_COOLDOWN_MS;
        this.inBattle = false;
        this.scene.resume();
        this.checkBadges();
        const team = foes.length === 1 ? `${challengerName}'s ${getSpecies(foes[0].speciesId).name}` : `${challengerName}'s team of ${foes.length}`;
        this.ui.showNotice(
          state.outcome === 'won'
            ? `You beat ${team} and take ${coinsText(challenge.fee * 2)}.`
            : state.outcome === 'fled'
              ? `You backed down and lost ${coinsText(challenge.fee)}.`
              : `${team.charAt(0).toUpperCase()}${team.slice(1)} won. You lose ${coinsText(challenge.fee)}.`,
          5000,
        );
        this.afterPlayerAction();
      },
    };
    this.scene.pause();
    this.scene.launch('BattleScene', data);
  }

  /** After selling or buying a creature: the world moves on, and the party panel catches up. */
  private tradeCreature(world: WorldState, done: boolean, reply: string): void {
    if (done) {
      this.world = world;
      this.afterPlayerAction();
    }
    this.showCreatures(reply);
  }

  /** The counter at this town's creature store or pit: pick things one at a time, until leaving. */
  private openShop(counter: Counter, note?: string, last?: ItemId): void {
    const menu = shopMenu(this.world, counter, note, last);
    this.openMenu(counter === 'pit' ? 'pit-shop' : 'shop', menu.speaker, menu.line, menu.choices);
  }

  private buyAtShop(counter: Counter, item: ItemId): void {
    const result = buyItem(this.world, this.townHere(), item);
    if (result.outcome.done) {
      this.world = result.world;
      this.afterPlayerAction();
    }
    this.openShop(counter, buyReply(this.world, result.outcome), item);
  }

  /** The items panel (U): everything the player carries, regular items and black-market goods. */
  private openItemsPanel(note?: string): void {
    const menu = itemsPanelMenu(this.world, note);
    this.openMenu('items', 'Your things', menu.line, menu.choices);
  }

  /** The player picked something in the items panel. Healing and revives are used on the party, and a treat on one of them; the rest explains itself. */
  private onItemChoice(choice: ItemChoice): void {
    if (choice.kind === 'back') return;
    if (choice.kind === 'good' && TEACHING_GOODS.includes(choice.goodId)) {
      this.openTeachCreatures(choice.goodId);
      return;
    }
    if (choice.kind === 'use') {
      this.useOnParty(choice.item);
      return;
    }
    if (choice.kind === 'treat' && choice.index === undefined) {
      const menu = treatMenu(this.world);
      this.openMenu('items', 'Training Treat', menu.line, menu.choices);
      return;
    }
    if (choice.kind === 'treat') {
      const result = giveTreat(this.world, choice.index!);
      if (result.outcome.done) {
        this.world = result.world;
        this.saveNow();
      }
      this.openItemsPanel(treatReply(result.outcome));
      return;
    }
    if (choice.kind === 'panel') return this.openItemsPanel();
    this.openItemsPanel(itemInfoLine(choice));
  }

  /** The picker for Nuclear Material or Easy Street: which creature to teach. */
  private openTeachCreatures(goodId: string, note?: string): void {
    const menu = teachCreatureMenu(this.world, goodId);
    this.openMenu('teach', goodId === 'nuclear-material' ? 'Nuclear Material' : 'Easy Street', note ? `${note} ${menu.line}` : menu.line, menu.choices);
  }

  /** The player picked a step in the teaching picker: a creature, a move, or a move to forget. */
  private onPickerChoice(choice: PickerChoice): void {
    if (choice.kind === 'back') {
      this.openItemsPanel();
      return;
    }
    if (choice.kind === 'creature') {
      if (choice.goodId === 'easy-street') {
        const menu = teachMoveMenu(this.world, choice.goodId, choice.index);
        this.openMenu('teach', 'Easy Street', menu.line, menu.choices);
        return;
      }
      this.teachStep(choice.goodId, choice.index, undefined);
      return;
    }
    if (choice.kind === 'move') {
      this.teachStep(choice.goodId, choice.index, choice.moveId);
      return;
    }
    this.applyTeaching(choice.goodId, choice.index, { moveId: choice.moveId ?? undefined, forgetId: choice.forgetId });
  }

  /** Once a creature (and any move) is chosen: a full creature must forget one first; otherwise it's taught now. */
  private teachStep(goodId: string, index: number, moveId: string | undefined): void {
    if (isFull(this.world, index)) {
      const menu = teachForgetMenu(this.world, goodId, index, moveId ?? null);
      this.openMenu('teach', goodId === 'nuclear-material' ? 'Nuclear Material' : 'Easy Street', menu.line, menu.choices);
      return;
    }
    this.applyTeaching(goodId, index, { moveId });
  }

  private applyTeaching(goodId: string, index: number, pick: TeachPick): void {
    const result = useTeachingGood(this.world, goodId, index, pick);
    if (!result.outcome.done) {
      this.openTeachCreatures(goodId, teachRefusalLine(result.outcome.reason, result.outcome.text));
      return;
    }
    this.world = result.world;
    this.saveNow();
    const o = result.outcome;
    const text = `${o.creatureName} learned ${o.learned}.${o.forgot ? ` It forgot ${o.forgot}.` : ''}${o.weakened ? ' Easy Street took half its health.' : ''}`;
    this.openItemsPanel(text);
  }

  /** Gives healing or a revive to the creature that needs it. */
  private useOnParty(item: CareId): void {
    const result = useOnParty(this.world, item);
    if (result.outcome.done) {
      this.world = result.world;
      this.saveNow();
    }
    this.openItemsPanel(useReply(result.outcome));
  }

  /** The party to the nearest vet, counted from the town the player is in, or the nearest one (playerVet.ts). */
  private goToVet(): void {
    const result = healAtVet(this.world, this.vetFrom());
    const reply = vetReply(this.world, result.outcome);
    if (result.outcome.done) {
      this.world = result.world;
      this.afterPlayerAction();
    }
    this.showCreatures(reply);
  }

  private showPortfolio(): void {
    const { summary, table, sections } = portfolioLines(portfolioOf(this.world));
    this.ui.showPortfolio(summary, sections, table);
  }

  /** The statistics of the town the player is in, and the county's (every town's figures added up). */
  private showStats(): void {
    const stats = Object.values(allTownStats(this.world)).sort((a, b) => a.townId.localeCompare(b.townId));
    const here = this.townHere();
    const { summary, sections } = townStatsPanel(this.world, stats, here ? { id: here, name: TOWNS[here].name } : null);
    this.ui.showStats(summary, sections);
  }

  private showRelationships(): void {
    const { summary, sections } = relationshipsPage(this.world, this.townHere());
    this.ui.showRelationships(summary, sections);
  }

  private showBadges(): void {
    const { summary, sections } = badgePage(this.badges, this.world, this.story);
    this.ui.showBadges(summary, sections);
  }

  /** Something that counts towards a badge has happened. */
  private countForBadge(what: BadgeCount): void {
    this.badges = tally(this.badges, what);
    this.checkBadges();
  }

  /** Gives the player any badge they've just earned. */
  private checkBadges(): void {
    const { badges, won } = awardBadges(this.badges, this.world, this.story);
    this.badges = badges;
    for (const badge of won) this.ui.announceBadge(badge.name, badge.won);
  }

  /** Every gang in the county, the player's own first (npc/gangPage.ts). */
  private showGangs(): void {
    const { summary, sections } = gangPage(this.world, this.townHere());
    this.ui.showGangs(summary, sections, `${gangLedByPlayer(this.world.gangs) ? 'O give orders  ·  ' : gangOf(this.world, PLAYER_ID) ? 'O gang politics  ·  ' : warConcerns(this.world) ? 'O the war  ·  ' : ''}K close  ·  ↑↓ scroll`);
  }

  /** The player in their gang: a boss's orders, a member's politics (npc/gangPage.ts). */
  private onOrdersChoice(choice: OrdersChoice): void {
    const show = (menu: { line: string; choices: ChoiceOption[] } | null) => {
      if (menu) this.openMenu('orders', 'Your gang', menu.line, menu.choices);
    };
    const change = (world: WorldState, note: string) => {
      this.world = world;
      this.afterPlayerAction();
      show(gangMenu(this.world, note));
    };
    switch (choice.kind) {
      case 'menu':
        return show(gangMenu(this.world));
      case 'ask':
        return show(ordersMenu(this.world, choice));
      case 'give':
        return change(giveOrders(this.world, choice.change), 'Done.');
      case 'stand':
        return change(standInGang(this.world, choice.stands), choice.stands ? 'Your name is down.' : 'Your name is off.');
      case 'lean-menu':
        return show(leanMenu(this.world));
      case 'lean': {
        const leaned = leanOn(this.world, choice.memberId);
        return change(leaned.world, leanReply(leaned.world, choice.memberId, leaned.gaveIn));
      }
      case 'coup-ask':
        return show(coupMenu(this.world, this.townHere(), this.playerState.party.some((c) => !isKnockedOut(c))));
      case 'coup':
        return this.startCoup();
      case 'war':
        return this.onWarChoice(choice.choice);
    }
  }

  /** The player goes for their boss's job: a battle against the boss and the loyal, or a walkover if none of them has a creature. */
  private startCoup(): void {
    const coup = bossToTopple(this.world);
    if (!coup) return;
    const foes = coupFoes(this.world);
    const lead = this.playerState.party.findIndex((c) => !isKnockedOut(c));
    if (foes.length === 0) return this.afterCoup(true);
    if (lead < 0) return;
    this.fightGang(foes, this.world.people[coup.bossId].name, (won, after) => this.afterCoup(won, foes, after));
  }

  /** A battle against gang members' creatures, one after another. `done` hears who won, and how the foes were left. */
  private fightGang(foes: readonly Defender[], ownerName: string, done: (won: boolean, after: readonly Creature[]) => void, extra: Partial<BattleSceneData> = {}): void {
    const lead = this.playerState.party.findIndex((c) => !isKnockedOut(c));
    const team = foes.map((f) => f.creature);
    const teamHealth = team.reduce((sum, c) => sum + c.health, 0);
    this.inBattle = true;
    this.directionInput.clear();
    this.player.move(null);
    this.ui.setPrompt(null);
    const data: BattleSceneData = {
      ally: companionAlly(this.story, false),
      player: this.playerState.party[lead],
      party: this.playerState.party,
      wild: team[0],
      foes: team,
      trainer: true,
      ownerName,
      canRecruit: false,
      foods: {},
      bag: this.world.people[PLAYER_ID].items,
      onEnd: (state, _foods, itemsUsed) => {
        for (const item of itemsUsed) this.world = usedItem(this.world, item);
        this.playerState = { ...this.playerState, party: [...state.party] };
        this.learnFromBattle(state.active, state, teamHealth - state.foes.reduce((sum, c) => sum + Math.max(0, c.health), 0));
        this.directionInput.clear();
        this.encounterCooldownUntil = this.game.loop.time + ENCOUNTER_COOLDOWN_MS;
        this.inBattle = false;
        this.scene.resume();
        done(state.outcome === 'won', state.foes);
      },
      ...extra,
    };
    this.scene.pause();
    this.scene.launch('BattleScene', data);
  }

  /** The player in a gang war (npc/warMenu.ts, simulation/playerWar.ts). */
  private onWarChoice(choice: WarChoice): void {
    const show = (menu: { line: string; choices: ChoiceOption[] }) => this.openMenu('orders', 'War', menu.line, menu.choices);
    const change = (world: WorldState, note: string) => {
      this.world = world;
      this.afterPlayerAction();
      show(warMenu(this.world, note));
    };
    const news = (events: readonly WorldEvent[]) => events.map((e) => this.describeEvent(e)).join(' ');
    switch (choice.act) {
      case 'menu':
        return show(warMenu(this.world));
      case 'targets':
        return show(targetsMenu(this.world));
      case 'help':
        return show(helpMenu(this.world));
      case 'join':
        return show(joinMenu(this.world));
      case 'attack': {
        const declared = playerDeclares(this.world, choice.id);
        return change(declared.world, news(declared.events));
      }
      case 'ask': {
        const asked = askForHelp(this.world, choice.id);
        return change(asked.world, asked.event ? news([asked.event]) : 'They wished you the very best of luck.');
      }
      case 'join-side': {
        const joined = playerJoins(this.world, choice.id, choice.side);
        return change(joined.world, news([joined.event]));
      }
      case 'buy-off': {
        const paid = buyOff(this.world);
        return change(paid.world, news([paid.event]));
      }
      case 'pay': {
        const spared = payToBeSpared(this.world, choice.id);
        return change(spared.world, `They took the ${spared.paid} coins and painted a little cross on your doors.`);
      }
      case 'fight':
        return this.fightInWar(choice.id);
    }
  }

  private fightInWar(warId: string): void {
    const war = this.world.wars?.[warId];
    if (!war) return;
    const refusal = cantFight(this.world, war, this.townHere(), this.playerState.party.some((c) => !isKnockedOut(c)));
    if (refusal) {
      const menu = warMenu(this.world, refusal);
      return this.openMenu('orders', 'War', menu.line, menu.choices);
    }
    const foes = warFoes(this.world, war);
    const finish = (won: boolean, after: readonly Creature[]) => {
      const inIt = playersWar(this.world)?.war.id === warId;
      const news = warFightNews(this.world, war, won, inIt);
      this.world = endWarFight(this.world, warId, won, foes, after);
      this.afterPlayerAction();
      this.ui.showNotice(news, 8000);
    };
    if (foes.length === 0) return finish(true, []);
    const first = foes[0];
    this.fightGang(foes, first.kind === 'carried' ? this.world.people[first.personId].name : 'The gang', finish);
  }

  /** A gang come to collect from one of the player's own businesses, close enough to step in. */
  private gangAtMyDoor(): VisitScript | null {
    return this.playerState.party.some((c) => !isKnockedOut(c)) ? this.gangVisits.visitAt(PLAYER_ID, this.playerTile(), DEFEND_WITHIN_TILES) : null;
  }

  /** The player takes on the collectors at their own door (simulation/stolenGuards.ts). If they lose, the visit goes on as it would have. */
  private defendBusiness(visit: VisitScript): void {
    const lead = this.playerState.party.find((c) => !isKnockedOut(c));
    if (!lead) return;
    this.gangVisits.stepInto(visit);
    const foes = collectorsTeam(this.world, visit.gangIds);
    const finish = (won: boolean, after: readonly Creature[]) => {
      const { world, paid } = endDefence(this.world, visit, won, foes, after, lead);
      this.world = world;
      const gang = visit.gangName[0].toUpperCase() + visit.gangName.slice(1);
      if (!won) {
        // (The visit isn't planned again: they carry on with what they came for.)
        this.refreshStatus();
        this.saveNow();
        this.ui.showNotice(`${gang} step over you and carry on to the ${businessWord(visit.marketId)}.`, 5000);
        return;
      }
      this.gangVisits.callOff(visit, foes.length > 0 ? 'All right! ALL RIGHT! We were just BROWSING!' : 'We didn’t bring anything with TEETH! Run!');
      this.badges = tally(this.badges, 'defended');
      this.time.delayedCall(DEFENDED_MS, () => this.afterPlayerAction());
      this.ui.showNotice(`You saw off ${visit.gangName}!${paid > 0 ? ` They paid you ${coinsText(paid)} to stop.` : ''}`, 5000);
    };
    if (foes.length === 0) return finish(true, []);
    this.fightGang(foes, visit.gangName, finish);
  }

  /** The player fights whoever has one of their guards, to get it back (simulation/stolenGuards.ts). */
  private takeBack(holderId: string): void {
    const [stolen] = heldBy(this.world, holderId);
    if (!stolen) return;
    const it = getSpecies(stolen.creature.speciesId).name;
    if (!this.playerState.party.some((c) => !isKnockedOut(c))) {
      this.ui.showNotice(`None of your creatures can stand. Heal up, then come back for your ${it}.`, 5000);
      return;
    }
    const foes = rescueTeam(this.world, stolen);
    const finish = (won: boolean, after: readonly Creature[]) => {
      const { world, event } = endRescue(this.world, stolen, won, foes, after);
      this.world = world;
      if (event) this.badges = tally(this.badges, 'rescued');
      this.afterPlayerAction();
      this.ui.showNotice(event ? this.describeEvent(event) : `They still have your ${it}. It looked embarrassed for you.`, 6000);
    };
    if (foes.length === 0) return finish(true, []);
    this.fightGang(foes, this.world.people[holderId].name, finish);
  }

  private afterCoup(won: boolean, foes: readonly Defender[] = [], after: readonly Creature[] = []): void {
    const ended = endCoup(this.world, won, foes, after);
    this.world = ended.world;
    this.afterPlayerAction();
    this.ui.showNotice(`${this.describeEvent(ended.event)}${won ? ' Press K, then O, to give your first orders.' : ''}`, 9000);
  }

  /** The town the player is in, or the nearest one. */
  private nearestTown(): string {
    const here = this.playerTile();
    const far = (b: (typeof WORLD_BUILDINGS)[number]) => Math.hypot(b.door.x - here.x, b.door.y - here.y);
    return this.townHere() ?? WORLD_BUILDINGS.reduce((best, b) => (far(b) < far(best) ? b : best)).townId;
  }

  /** N: the local paper, then everything else, then closed. */
  private toggleNews(): void {
    if (this.ui.isNewsOpen && this.newsPage === 'paper') {
      this.newsPage = 'list';
      this.showNews();
      return;
    }
    this.newsPage = 'paper';
    if (this.ui.isNewsOpen) {
      this.ui.hideNews();
      return;
    }
    this.player.move(null);
    this.ui.setPrompt(null);
    this.showNews();
  }

  /** The NPC the player is facing and close enough to talk to, if any. */
  private findInteractionTarget(): NpcSprite | null {
    const point = interactionPoint(this.player.feetCenter, this.player.facing, INTERACT_REACH);
    const near = (npc: NpcSprite) => !npc.isIndoors && rectContains(inflateRect(npc.feetRect, INTERACT_MARGIN), point);
    if (this.researcher && near(this.researcher)) return this.researcher;
    // (A town waiting on the player comes before a chat: there's always somebody standing about at the door.)
    if (this.campaignStop()) return null;
    const other = this.npcs.find(near) ?? this.trainers.find(({ sprite }) => near(sprite))?.sprite;
    if (other) return other;
    // The companion is always close by, so a door comes first.
    return this.companion && near(this.companion) && !this.buildingAtDoor() && !this.storyDoor() ? this.companion : null;
  }

  private onInteract(): void {
    if (this.riding) return;
    if (this.conversation?.dialogue.isChoosing) {
      this.confirmChoice();
      return;
    }
    if (this.conversation) {
      this.advanceConversation();
      return;
    }
    if (this.subplots.canStepIn) {
      this.stepIntoSubplot();
      return;
    }
    const visit = this.gangAtMyDoor();
    if (visit) {
      this.defendBusiness(visit);
      return;
    }
    const stranger = this.hitman.inReach;
    if (stranger) {
      this.confrontHitman(stranger.contract, stranger.npc);
      return;
    }
    const npc = this.findInteractionTarget();
    if (!npc && this.atTownHallDoor()) {
      this.enterTownHall();
      return;
    }
    const way = npc ? null : this.storyDoor();
    if (way) {
      way.go();
      return;
    }
    if (!npc) {
      const door = this.buildingAtDoor();
      if (!door) {
        const trace = this.traceHere();
        if (trace) {
          this.ui.showNotice(trace.look, 6000);
          if (!this.lookedAt.has(trace.look)) {
            this.lookedAt.add(trace.look);
            this.countForBadge('looked');
          }
          return;
        }
        const plot = this.plotHere();
        if (plot) this.openPlotMenu(plot.townId, plot.plotIndex);
        return;
      }
      // A high-rise: the list of its floors first, every storefront and home in it.
      const highRise = highRiseOf(this.world, door.id);
      if (highRise) this.openFloorsMenu(highRise, 0);
      else if (door.kind === 'home') this.openHomeMenu(door.id);
      else if (this.hasBusiness(door.id)) this.openDoorMenu(door.id);
      else this.openStorefrontMenu(door.id);
      return;
    }
    if (npc === this.companion) {
      this.researcherSays([chatter(this.story, this.character, this.companionChats++)]);
      return;
    }
    if (npc === this.researcher) {
      this.talkToResearcher();
      return;
    }
    const trainer = this.trainers.find((t) => t.sprite === npc);
    if (trainer) {
      const legend = legendsAsleep(this.story).find((l) => legendGuardsLeft(this.story, l).some((g) => g.id === trainer.trainer.id));
      // Whichever of a Legendary's guards the player talks to, it's the next one's turn.
      const next = legend ? this.nextLegendGuard(legend) : trainer;
      if (next) this.challenge(next.trainer, next.sprite);
      else this.talkToResearcher();
      return;
    }
    // Anyone the world knows can be talked to, threatened or mobbed up with; anyone else just talks.
    if (npc.definition.id === MARTA_ID && this.isOwedStarter) this.startConversation(npc);
    else if (this.world.people[npc.definition.id] && !isPlayer(npc.definition.id)) this.openApproach(npc);
    else this.startConversation(npc);
  }

  /** What the line under an NPC's name says: what they do today, or a hand-written NPC's own job title. */
  private subtitleFor(npc: NpcSprite): string {
    const { id, occupation } = npc.definition;
    if (!NPCS.some((def) => def.id === id)) return occupationFor(id, this.world);
    const homeless = this.world.people[id]?.homeless ?? false;
    return homeless ? `Formerly ${occupation[0].toLowerCase()}${occupation.slice(1)}` : occupation;
  }

  /** The player walks up to someone: Talk, Threaten, Mob up and the rest. */
  private openApproach(npc: NpcSprite): void {
    npc.face(directionToward(npc.feetCenter, this.player.feetCenter));
    const { id, name } = npc.definition;
    this.conversation = {
      kind: 'talk',
      npc,
      speaker: name,
      subtitle: this.subtitleFor(npc),
      dialogue: new Conversation([approachLine(name)], approachChoices(this.world, id)),
      heals: false,
    };
    this.player.move(null);
    this.ui.setPrompt(null);
    this.showCurrentLine();
  }

  private startConversation(npc: NpcSprite): void {
    npc.face(directionToward(npc.feetCenter, this.player.feetCenter));
    const news = mostNotableNews(latestDayEventsFor(this.world, npc.definition.id));
    const homeless = this.world.people[npc.definition.id]?.homeless ?? false;
    const shopId = npc.definition.shopId;
    const shopClosed = shopId !== undefined && !this.world.markets[shopId];
    const said = npc.definition.id === RIVAL_ID ? rivalSays(this.world, this.story, this.character) : null;
    const definition = said ? { ...npc.definition, dialogue: { firstMeeting: [said], returning: [[said]] } } : npc.definition;
    const { lines: usual, choices, heals } = conversationFor(definition, npc.npcState, this.playerState, news, { homeless, shopClosed, freshStart: this.isOwedStarter });
    // (Hand-written people keep to their own lines.)
    const { people, gangs, markets, day } = this.world;
    const id = npc.definition.id;
    const buzz = people[id] && id !== RIVAL_ID && !NPCS.some((def) => def.id === id) ? goodsLine(id, people[id], gangs, people, markets, day) : null;
    // ...or a bit of gossip about their town, if there's any the player hasn't heard.
    const hint = buzz || !people[id] || id === RIVAL_ID || NPCS.some((def) => def.id === id) ? null : gossipFrom(id, hintsIn(this.world, people[id].townId, this.world.msIntoDay / DAY_LENGTH_MS, this.comingVisits), this.heard);
    if (hint) {
      this.heard.add(hint.id);
      this.countForBadge('overheard');
    }
    const lines = buzz ? [...usual, buzz] : hint ? [...usual, hint.text] : usual;
    this.conversation = {
      kind: 'talk',
      npc,
      speaker: npc.definition.name,
      subtitle: this.subtitleFor(npc),
      dialogue: new Conversation(lines, choices),
      heals,
      talked: true,
    };
    this.player.move(null);
    this.ui.setPrompt(null);
    this.showCurrentLine();
  }

  private advanceConversation(): void {
    if (!this.conversation) return;
    if (this.conversation.dialogue.advance()) {
      this.showCurrentLine();
      return;
    }
    const { npc, heals, talked, then, trainerId } = this.conversation;
    if (npc) {
      if (talked) npc.npcState = recordConversation(npc.npcState);
      npc.faceIdle();
    }
    if (heals) {
      this.playerState = healParty(this.playerState);
    }
    this.conversation = null;
    this.ui.hideDialogue();
    this.saveNow();
    if (this.noticeAfterTalk) this.ui.showNotice(this.noticeAfterTalk, 14000);
    this.noticeAfterTalk = null;
    if (then === 'name-gang' && npc) this.openNaming(npc);
    if (then === 'trainer-battle' && trainerId) this.startTrainerBattle(trainerId);
    if (then === 'trainer-leaves' && trainerId) this.seeTrainerOff(trainerId);
    if (then === 'gang-fight') this.startGangFight();
    if (then === 'wolf-leaves') this.sendStoryCastOff(this.playerTile());
    if (then === 'squeeze-healing') this.squeezeHealing(true);
    if (then === 'squeeze-fight') this.startSqueezeFight();
    if (then === 'tournament-healing') this.tournamentTalk(ANNOUNCER.id, [roundLine(this.story, this.character, true)], { then: 'tournament-round' });
    if (then === 'tournament-round') this.startTournamentRound();
    if (then === 'group-leaves' && trainerId) this.sendGroupHome(trainerId);
    if (then === 'group-choice' && trainerId) this.fetchGroup(trainerId);
    if (then === 'granny-goes') this.grannyGoes();
    if (then === 'ranch-door') this.enterRanch();
    if (then === 'pen-opens') this.talkToGroup(groupsLeft(this.story).find((g) => g.id === 'kitchen')!);
    if (then === 'lot-sold') {
      this.buyerSetsOff();
      this.ui.showNotice(BUYER_LEAVES, 12000);
    }
    if (then === 'tournament-leaves' && COLOSSEUM) this.sendStoryCastOff(COLOSSEUM.door);
  }

  /** The player picked the highlighted option: a creature to use its power, or a starter. */
  private confirmChoice(): void {
    if (!this.conversation) return;
    const { kind, npc, dialogue } = this.conversation;
    const choice = dialogue.selectedChoice;
    if (!choice) return;

    if (kind === 'power') {
      this.conversation = null;
      this.ui.hideDialogue();
      if (choice.id !== CANCEL) this.usePower(Number(choice.id));
      return;
    }
    if (kind === 'story-choice') {
      this.conversation = null;
      this.ui.hideDialogue();
      if (choice.id === 'sell' || choice.id === 'keep') this.onStoryChoice(choice.id);
      else if (choice.id.startsWith('side:')) this.onSideChoice(choice.id);
      else if (choice.id.startsWith('meet:')) this.onResearcherAnswer(choice.id.slice('meet:'.length));
      else if (choice.id.startsWith('granny:')) this.onGrannyChoice(choice.id.slice('granny:'.length) as GrannyFate);
      else if (choice.id.startsWith('end:')) this.onEndSideChoice(choice.id.slice('end:'.length));
      else if (choice.id.startsWith('ranch:')) this.onFlattenChoice(choice.id.slice('ranch:'.length));
      else if (choice.id.startsWith('mask:')) this.onMaskedAnswer(choice.id.slice('mask:'.length));
      else if (choice.id.startsWith('fate:')) this.onFateChoice(choice.id.slice('fate:'.length));
      else if (readRaceChoice(choice.id)) this.onRaceChoice(readRaceChoice(choice.id)!);
      else if (choice.id.startsWith('talk:')) this.onTalkAnswer(choice.id.slice('talk:'.length));
      else if (choice.id.startsWith('camp:')) this.onCampaignChoice(choice.id.slice('camp:'.length));
      else if (choice.id.startsWith('police:')) this.onPoliceChoice(choice.id.slice('police:'.length));
      else if (choice.id.startsWith('wolf:')) this.onWolfAnswer(choice.id === 'wolf:yes');
      else if (choice.id.startsWith('avenger:')) this.onAvengerChoice(choice.id.slice('avenger:'.length));
      else if (choice.id.startsWith('hitman:')) this.onHitmanChoice(choice.id.slice('hitman:'.length));
      else if (choice.id.startsWith('uprising:')) this.onUprisingChoice(choice.id.slice('uprising:'.length));
      else if (choice.id.startsWith('subplot:')) this.onSubplotChoice(choice.id.slice('subplot:'.length));
      return;
    }
    if (kind === 'teach') {
      const pick = readPickerChoice(choice.id);
      this.conversation = null;
      this.ui.hideDialogue();
      if (pick) this.onPickerChoice(pick);
      return;
    }
    if (kind === 'shop' || kind === 'pit-shop') {
      const item = readShopChoice(choice.id);
      this.conversation = null;
      this.ui.hideDialogue();
      if (item) this.buyAtShop(kind === 'shop' ? 'store' : 'pit', item);
      return;
    }
    if (kind === 'items') {
      const item = readItemChoice(choice.id);
      this.conversation = null;
      this.ui.hideDialogue();
      if (item) this.onItemChoice(item);
      return;
    }
    if (kind === 'council') {
      const election = readElectionChoice(choice.id);
      this.conversation = null;
      this.ui.hideDialogue();
      if (election) this.onElectionChoice(election);
      const president = readPresidentChoice(choice.id);
      if (president) this.onPresidentChoice(president);
      return;
    }
    if (kind === 'orders') {
      const orders = readOrdersChoice(choice.id);
      this.conversation = null;
      this.ui.hideDialogue();
      if (orders) this.onOrdersChoice(orders);
      return;
    }
    if (kind === 'media') {
      const media = readMediaChoice(choice.id);
      this.conversation = null;
      this.ui.hideDialogue();
      if (media?.kind === 'clean') this.cleanName(media.marketId);
      return;
    }
    if (kind === 'prop') {
      const store = readStorefrontChoice(choice.id);
      const develop = store ? null : readDevelopChoice(choice.id);
      const prop = store || develop ? null : readBuildingChoice(choice.id);
      this.conversation = null;
      this.ui.hideDialogue();
      if (store) this.onStorefrontChoice(store);
      else if (develop) this.onDevelopChoice(develop);
      else if (prop) this.onBuildingChoice(prop);
      return;
    }
    if (kind === 'run') {
      const run = readManageChoice(choice.id);
      this.conversation = null;
      this.ui.hideDialogue();
      if (run) this.onManageChoice(run);
      return;
    }
    if (kind === 'sell') {
      const sell = readSellChoice(choice.id);
      this.conversation = null;
      this.ui.hideDialogue();
      if (sell) this.onSellChoice(sell);
      return;
    }
    if (kind === 'menu' || kind === 'confirm-new-game') {
      this.conversation = null;
      this.ui.hideDialogue();
      this.onMenuChoice(choice.id);
      return;
    }

    const talk = readPlayerTalkChoice(choice.id);
    if (talk) {
      this.onPlayerTalkChoice(talk);
      return;
    }

    const offer = npc?.definition.starterOffer;
    if (!npc || !offer) return;
    const again = this.isOwedStarter;
    this.playerState = again ? anotherStarter(this.playerState, choice.id) : chooseStarter(this.playerState, choice.id);
    if (again) this.story = hasFreshStarter(this.story);
    // The NPC reacts to the choice; the conversation ends after that.
    this.conversation = {
      ...this.conversation,
      dialogue: new Conversation(starterChosenLines(offer, choice.id, again)),
      heals: false,
    };
    this.ui.hideChoices();
    this.showCurrentLine();
  }

  /** The player chose what to do with the person they walked up to; they reply, and the world changes. */
  private onPlayerTalkChoice(choice: PlayerTalkChoice): void {
    const conversation = this.conversation;
    if (!conversation?.npc) return;
    const npc = conversation.npc;
    const id = npc.definition.id;
    const before = this.world;
    const reply = (lines: string[], then?: 'name-gang') => {
      this.conversation = { ...conversation, dialogue: new Conversation(lines), then };
      this.ui.hideChoices();
      this.showCurrentLine();
    };
    switch (choice.kind) {
      case 'never-mind':
        this.advanceConversation();
        return;
      case 'service':
        this.conversation = null;
        this.ui.hideChoices();
        this.ui.hideDialogue();
        this.useDoorService(choice.service);
        return;
      case 'goods': {
        const menu = goodsForSaleMenu(this.world, id);
        this.conversation = { ...conversation, dialogue: new Conversation([menu.line], menu.choices) };
        this.ui.hideChoices();
        this.showCurrentLine();
        return;
      }
      case 'buy-good': {
        const result = buyBlackMarketGood(this.world, choice.sellerId, choice.goodId);
        if (result.outcome.done) {
          this.world = result.world;
          this.afterPlayerAction();
        }
        reply(goodsReplyLines(result.outcome));
        return;
      }
      case 'hit':
      case 'hit-price': {
        const menu = choice.kind === 'hit' ? hitMenu(this.world, id, this.townHere() ?? this.world.people[id].townId, choice.page) : hitPriceMenu(this.world, id, choice.targetId);
        this.conversation = { ...conversation, dialogue: new Conversation([menu.line], menu.choices) };
        this.ui.hideChoices();
        this.showCurrentLine();
        return;
      }
      case 'hit-work': {
        const menu = workMenu(this.world, id, this.townHere() ?? this.world.people[id].townId);
        this.conversation = { ...conversation, dialogue: new Conversation([menu.line], menu.choices) };
        this.ui.hideChoices();
        this.showCurrentLine();
        return;
      }
      case 'hit-take':
        this.world = takeOn(this.world, gangOf(this.world, id)!, choice.job, this.townHere() ?? this.world.people[id].townId);
        reply(takenLines(this.world, choice.job));
        break;
      case 'hit-warn':
        if (playersJob(this.world)!.gangId === WOLVES_ID) this.story = noteWolfJob(this.story, 'warned');
        this.world = warnTarget(this.world, playersJob(this.world)!);
        reply([...DEED.warned]);
        break;
      case 'hit-do':
        this.conversation = null;
        this.ui.hideDialogue();
        this.doTheJob(playersJob(this.world)!, npc);
        return;
      case 'hit-hire':
        this.world = hire(this.world, gangOf(this.world, id)!.id, PLAYER_ID, choice.targetId);
        reply([...HIRED_LINES]);
        break;
      case 'talk':
        this.conversation = null;
        this.ui.hideDialogue();
        this.startConversation(npc);
        return;
      case 'ask-job': {
        const result = askForJob(this.world, choice.marketId);
        this.world = result.world;
        reply(jobReplyLines(result.answer, choice.marketId));
        break;
      }
      case 'leave-job':
        this.world = leaveJob(this.world).world;
        reply(leaveReplyLines());
        break;
      case 'take-back':
        this.conversation = null;
        this.ui.hideChoices();
        this.ui.hideDialogue();
        this.takeBack(id);
        return;
      case 'threaten': {
        const choices = threatChoices(this.world, id);
        if (choices) {
          this.conversation = { ...conversation, dialogue: new Conversation([this.watchingOfficer() ? `${THREAT_QUESTION} ${watchedLine(this.shortNameOf(this.watchingOfficer()!))}` : THREAT_QUESTION], choices) };
          this.ui.hideChoices();
          this.showCurrentLine();
          return;
        }
        this.threaten('robbed', id, null, (w) => rob(w, id), robReplyLines, (o) => !o.done, reply);
        break;
      }
      case 'demand-job': {
        const { marketId } = choice;
        this.threaten('demanded-job', id, marketId, (w) => demandJob(w, marketId), (o) => demandReplyLines(o, marketId), (o) => !o.hired, reply);
        break;
      }
      case 'extort': {
        const { marketId } = choice;
        this.threaten('extorted', id, marketId, (w) => extort(w, marketId), extortReplyLines, (o) => !o.done, reply);
        break;
      }
      case 'offer':
        this.conversation = { ...conversation, dialogue: new Conversation([OFFER_QUESTION], offerChoices(this.world, id)) };
        this.ui.hideChoices();
        this.showCurrentLine();
        return;
      case 'buy':
      case 'buy-share': {
        const share = choice.kind === 'buy-share';
        this.conversation = { ...conversation, dialogue: new Conversation([payQuestion(this.world, choice.marketId, share)], payChoices(this.world, choice.marketId, share)) };
        this.ui.hideChoices();
        this.showCurrentLine();
        return;
      }
      case 'pay-cash': {
        const result = choice.share ? buyShare(this.world, choice.marketId) : buyBusiness(this.world, choice.marketId);
        this.world = result.world;
        reply(buyReplyLines(result.outcome, choice.marketId, choice.share));
        break;
      }
      case 'loan-down': {
        const { marketId, share, downPercent } = choice;
        this.conversation = { ...conversation, dialogue: new Conversation([termQuestion(this.world, marketId, share, downPercent)], termChoices(this.world, marketId, share, downPercent)) };
        this.ui.hideChoices();
        this.showCurrentLine();
        return;
      }
      case 'loan': {
        const result = buyOnLoan(this.world, choice.marketId, choice.share, choice.downPercent, choice.termDays);
        this.world = result.world;
        reply(loanReplyLines(result.outcome, choice.marketId, choice.share));
        break;
      }
      case 'demand-cut': {
        const { marketId } = choice;
        this.threaten('demanded-cut', id, marketId, (w, beaten) => demandCut(w, marketId, beaten), (o) => demandCutReplyLines(o, marketId), (o) => 'refused' in o, reply);
        break;
      }
      case 'force-sale': {
        const { marketId } = choice;
        this.threaten('forced-sale', id, marketId, (w, beaten) => forceSale(w, marketId, beaten), (o) => forceSaleReplyLines(o, marketId), (o) => 'refused' in o, reply);
        break;
      }
      case 'mob-up': {
        const answer = mobUpAnswer(this.world, id);
        const gangName = answer.kind === 'join' || answer.kind === 'recruit' ? this.world.gangs[answer.gangId].name : null;
        if (answer.kind === 'join') this.world = joinTheirGang(this.world, id).world;
        if (answer.kind === 'recruit') this.world = recruit(this.world, id).world;
        reply(mobUpReplyLines(answer, gangName), answer.kind === 'found' ? 'name-gang' : undefined);
        break;
      }
    }
    if (this.world !== before) this.afterPlayerAction();
  }

  /**
   * The player makes a threat, which the target's creature may fight first
   * (see playerFights.ts). If the threat would be refused anyway, or nothing
   * fights for them, it plays out as before. Otherwise a battle for the
   * stake: win, and the threat goes ahead with no refusing (`attempt` is told
   * the owner was `beaten`); lose or back down, and the player pays the stake.
   * `refused` says whether an outcome is a refusal.
   */
  private threaten<O>(
    act: ThreatAct,
    ownerId: string,
    marketId: string | null,
    attempt: (world: WorldState, beaten: boolean) => { world: WorldState; outcome: O; events: readonly WorldEvent[] },
    lines: (outcome: O) => string[],
    refused: (outcome: O) => boolean,
    reply: (lines: string[]) => void,
  ): void {
    // The story notes the threat at once, before the day's news can push it out (story/rockBottom.ts).
    const answer = (said: string[]) => {
      this.story = noteThreats(this.world, this.story);
      reply(said);
    };
    const officerId = this.watchingOfficer();
    const trial = attempt(this.world, false);
    const defender = refused(trial.outcome) ? null : defenderAgainst(this.world, ownerId, marketId);
    if (!defender) {
      this.world = trial.world;
      this.seenBy(officerId, trial.events);
      answer(lines(trial.outcome));
      return;
    }
    const owner = this.shortNameOf(ownerId);
    const beast = getSpecies(defender.creature.speciesId).name;
    const whose = defender.kind === 'guard' ? 'the guard' : `their ${beast}`;
    const stake = threatStake(this.world, act, ownerId, marketId);
    const index = fighterIndex(this.playerState);
    if (index < 0) {
      const lost = seenOff(this.world, act, ownerId, marketId, defender.creature, stake);
      this.world = lost.world;
      answer([
        `${owner} whistles, and ${whose} ${defender.kind === 'guard' ? `${beast} ` : ''}bares its teeth. You've nothing on its feet to answer it with.`,
        lost.paid > 0 ? `You back off, and pay ${coinsText(lost.paid)} to make it go away.` : 'You back off, with nothing to pay them. Not today.',
      ]);
      return;
    }
    const fighter = this.playerState.party[index];
    this.inBattle = true;
    this.directionInput.clear();
    this.player.move(null);
    this.ui.setPrompt(null);
    this.ui.hideChoices();
    this.ui.hideDialogue();
    const data: BattleSceneData = {
      player: fighter,
      wild: defender.creature,
      canRecruit: false,
      foods: {},
      ownerName: owner,
      stake,
      onEnd: (state) => {
        this.learnFromBattle(index, state, defender.creature.health - state.wild.health);
        this.world = afterDefence(this.world, defender, state.wild, state.outcome === 'lost', fighter.health - state.player.health);
        let said: string[];
        if (state.outcome === 'won') {
          const done = attempt(this.world, true);
          this.world = done.world;
          this.seenBy(officerId, done.events);
          said = lines(done.outcome);
        } else {
          const lost = seenOff(this.world, act, ownerId, marketId, defender.creature, stake);
          this.world = lost.world;
          const pays = lost.paid > 0 ? `You pay ${owner} ${coinsText(lost.paid)}. The loser always pays.` : "You've nothing to pay them with. They'll remember that.";
          said =
            state.outcome === 'fled'
              ? ["Changed your mind, did you? That'll cost you.", pays]
              : [`Good ${beast}! Who's a good ${beast}? Now pay up, and take your sorry creature with you.`, pays];
        }
        this.directionInput.clear();
        this.encounterCooldownUntil = this.game.loop.time + ENCOUNTER_COOLDOWN_MS;
        this.inBattle = false;
        this.scene.resume();
        answer(said);
        this.afterPlayerAction();
      },
    };
    this.scene.pause();
    this.scene.launch('BattleScene', data);
  }

  /** After the player changes the world: the corner, the townsfolk's clothes, today's gang visits and the save catch up. */
  /** The campaign menu: stand in your town's next vote, or bribe a gang to supervise it. */
  private openCampaignMenu(note?: string): void {
    const menu = campaignMenu(this.world, note, this.townHere(), isStoryOver(this.story));
    this.openMenu('council', 'Council campaign', menu.line, menu.choices);
  }

  /** The councillor's distressed businesses, with how it works explained the first time. */
  private openBargains(note?: string): void {
    const explain = !isDone(this.story, BARGAINS_EXPLAINED_BEAT);
    const menu = bargainsMenu(this.world, note, explain);
    this.openMenu('council', 'Distressed businesses', menu.line, menu.choices);
    if (!explain) return;
    this.story = markDone(this.story, BARGAINS_EXPLAINED_BEAT);
    this.saveNow();
  }

  /** The player picked something in the campaign menus: plan a candidacy or a bribe, then show the plan. */
  private onElectionChoice(choice: ElectionChoice): void {
    let result: { world: WorldState; problem: CampaignProblem | null } | null = null;
    switch (choice.kind) {
      // Back from the sub-menus (bribing a gang, choosing an amount) returns to the campaign menu.
      case 'menu':
        return this.openCampaignMenu();
      // Back from the campaign menu itself closes it (the choice has already closed the dialogue).
      case 'back':
        return;
      case 'bribe-menu': {
        const menu = bribeGangMenu(this.world);
        this.openMenu('council', 'Bribe a gang', menu.line, menu.choices);
        return;
      }
      case 'gang': {
        const menu = bribeAmountMenu(this.world, choice.gangId);
        this.openMenu('council', 'Bribe a gang', menu.line, menu.choices);
        return;
      }
      case 'stand':
        result = setStanding(this.world, choice.stands, choice.townId);
        break;
      case 'keep':
        this.world = keepSeat(this.world, choice.townId);
        this.afterPlayerAction();
        this.openCampaignMenu(`You keep your seat in ${TOWNS[choice.townId]?.name ?? choice.townId}.`);
        return;
      case 'amount':
        result = setBribe(this.world, choice.gangId, choice.amount);
        break;
      case 'drop':
        result = setBribe(this.world, null, 0);
        break;
      case 'ads-menu': {
        const menu = advertsMenu(this.world);
        this.openMenu('council', 'Adverts', menu.line, menu.choices);
        return;
      }
      case 'ads':
        result = setAds(this.world, choice.coins);
        break;
      case 'bargains':
        return this.openBargains();
      case 'bargain': {
        const bought = buyBargain(this.world, choice.marketId);
        if (bought.outcome.done) {
          this.world = bought.world;
          const before = isDone(this.story, CHAPTER_5_BEATS.firstBargain);
          this.story = boughtBargain(this.story);
          this.refreshBuildingLabels();
          this.afterPlayerAction();
          // The first one in Chapter 5 closes the page, so what comes next can be read.
          if (!before && isDone(this.story, CHAPTER_5_BEATS.firstBargain)) this.townHallTaken();
          else this.openBargains(bargainReply(null));
        } else {
          this.openBargains(bargainReply(bought.outcome.reason));
        }
        return;
      }
    }
    if (!result) return;
    if (result.problem === null) {
      this.world = result.world;
      this.afterPlayerAction();
    }
    this.openCampaignMenu(campaignReply(result.problem));
  }

  /** Running for County President (npc/presidentMenu.ts): the ballot, and offers to any gang in the county. */
  private onPresidentChoice(choice: PresidentChoice): void {
    const show = (title: string, menu: { line: string; choices: ChoiceOption[] }) => this.openMenu('council', title, menu.line, menu.choices);
    const back = { id: electionChoiceId({ kind: 'menu' }), label: 'Back' };
    if (choice.kind === 'menu') return show('County President', presidentMenu(this.world, back));
    if (choice.kind === 'gangs') return show('Bribe a gang', presidentGangsMenu(this.world));
    if (choice.kind === 'gang') return show('Bribe a gang', presidentOfferMenu(this.world, choice.gangId));
    if (choice.kind === 'ads-menu') return show('Adverts', presidentAdvertsMenu(this.world));
    if (choice.kind === 'taxes') return show('Special taxes', presidentTaxesMenu(this.world));
    if (choice.kind === 'tax-kind') return show('Special taxes', presidentTaxMenu(this.world, choice.business));
    if (choice.kind === 'tax') {
      const set = setPlayerTax(this.world, choice.business, choice.percent);
      this.world = set.world;
      this.afterPlayerAction();
      return show('Special taxes', presidentTaxesMenu(this.world, set.note));
    }
    const result = choice.kind === 'run' ? runForPresident(this.world, choice.stands) : choice.kind === 'ads' ? setPresidentialAds(this.world, choice.coins, savingsOf(this.world, PLAYER_ID)) : offerGang(this.world, choice.gangId, choice.amount, savingsOf(this.world, PLAYER_ID));
    if (result.problem === null) {
      this.world = result.world;
      this.afterPlayerAction();
    }
    if (choice.kind === 'offer' && result.problem === null) return show('Bribe a gang', presidentGangsMenu(this.world));
    show('County President', presidentMenu(this.world, back, presidentReply(result.problem)));
  }

  private afterPlayerAction(): void {
    this.refreshStatus();
    this.dressTownsfolk();
    // Today now plays out a little differently, so the gangs' visits are planned again.
    this.planTodaysVisits();
    this.checkBadges();
    this.saveNow();
  }

  /** Asks the player to name the gang they're starting with this NPC. */
  private openNaming(npc: NpcSprite): void {
    const suggestion = suggestedGangName(this.world);
    this.naming = { npc, text: '', suggestion };
    this.player.move(null);
    this.ui.setPrompt(null);
    this.ui.showTextEntry('Name your gang', '', `Leave it blank for "${suggestion}"`);
  }

  /** A key while naming a gang: type, rub out, confirm with Enter, or back out with Escape. */
  private onNamingKey(event: KeyboardEvent): void {
    const naming = this.naming;
    if (!naming) return;
    event.preventDefault();
    if (event.repeat && (event.code === 'Enter' || event.code === 'Escape')) return;
    if (event.code === 'Escape') {
      this.naming = null;
      this.ui.hideTextEntry();
      this.sayAfterNaming(naming.npc, notFoundedLines());
      return;
    }
    if (event.code === 'Enter') {
      const name = naming.text.trim() || naming.suggestion;
      const problem = gangNameProblem(this.world, name);
      if (problem) {
        this.ui.showTextEntry('Name your gang', naming.text, problem);
        return;
      }
      this.naming = null;
      this.ui.hideTextEntry();
      try {
        this.world = foundGang(this.world, naming.npc.definition.id, name).world;
      } catch {
        // Things changed while the player thought about it (say, the day ended and they found work).
        this.sayAfterNaming(naming.npc, ["Actually... forget it. Things have changed."]);
        return;
      }
      this.afterPlayerAction();
      this.sayAfterNaming(naming.npc, foundedLines(fullGangName(name)));
      return;
    }
    if (event.code === 'Backspace') naming.text = naming.text.slice(0, -1);
    else if (NAME_KEY.test(event.key) && naming.text.length < GANG_NAME_MAX + 4) naming.text += event.key;
    else return;
    this.ui.showTextEntry('Name your gang', naming.text, `Leave it blank for "${naming.suggestion}"`);
  }

  /** The NPC says a last few lines once naming is done (or abandoned). */
  private sayAfterNaming(npc: NpcSprite, lines: string[]): void {
    this.conversation = { kind: 'talk', npc, speaker: npc.definition.name, subtitle: this.subtitleFor(npc), dialogue: new Conversation(lines), heals: false };
    this.showCurrentLine();
  }

  private showCurrentLine(): void {
    if (!this.conversation) return;
    const { speaker, subtitle, dialogue } = this.conversation;
    const hint = dialogue.isChoosing ? 'choose' : dialogue.hasMore ? 'more' : 'end';
    this.ui.showDialogue(speaker, subtitle, dialogue.line, hint);
    if (dialogue.isChoosing) {
      this.ui.showChoices(
        dialogue.choices.map((c) => c.label),
        dialogue.selectedIndex,
      );
    }
  }

  /** Asks which creature should use its outside-battle power. */
  private openPowerMenu(): void {
    if (isInTownHall(this.playerTile())) {
      this.ui.showNotice('Not in here! There are hostages. And very expensive carpets.');
      return;
    }
    if (isAboard(this.playerTile())) {
      this.ui.showNotice('Not in here! One hole and everyone gets wet.');
      return;
    }
    if (isInCouncil(this.playerTile())) {
      this.ui.showNotice(NO_POWER_IN_COUNCIL);
      return;
    }
    if (isInRanch(this.playerTile())) {
      const state = ranchState(this.story);
      if (state === 'open') this.askToFlatten();
      else this.ui.showNotice(state === 'flat' ? Ranch.ALREADY_FLAT : Ranch.NOT_YET);
      return;
    }
    if (isIslandPatch(this.playerTile())) {
      this.ui.showNotice(allFreed(this.story) ? NO_POWER_HERE : NO_POWER_YET);
      return;
    }
    if (!hasStarter(this.playerState)) {
      this.ui.showNotice("You don't have a creature yet.");
      return;
    }
    const choices: ChoiceOption[] = [];
    this.playerState.party.forEach((creature, index) => {
      const move = outsideBattleMove(creature);
      if (!move || creature.health <= 0) return;
      const name = getSpecies(creature.speciesId).name;
      choices.push({ id: String(index), label: `${name}: ${move.name} (reach ${blastRadius(creature)})` });
    });
    if (choices.length === 0) {
      this.ui.showNotice('None of your creatures can use a power right now. Maybe Marta can help.');
      return;
    }
    choices.push({ id: CANCEL, label: 'Never mind' });
    this.player.move(null);
    this.ui.setPrompt(null);
    this.conversation = {
      kind: 'power',
      npc: null,
      speaker: 'Creature power',
      subtitle: 'Destroys whatever is weak enough nearby',
      dialogue: new Conversation(['Which creature should use its power?'], choices),
      heals: false,
    };
    this.showCurrentLine();
  }

  /**
   * Shows what changed on the plots between two days: a fenced site where
   * work was agreed, the building where it was finished, and the garden
   * back where a site was given up.
   */
  private showConstruction(before: WorldState, after: WorldState): void {
    const doneBefore = before.built ?? {};
    const sitesBefore = before.sites ?? {};
    const doneAfter = after.built ?? {};
    const sitesAfter = after.sites ?? {};
    for (const id of Object.keys(doneAfter)) if (!doneBefore[id]) this.drawOnMap(this.constructionTiles(id, 'done'));
    // (A woodland lot changes as its trees come down, too.)
    for (const id of Object.keys(sitesAfter)) if (!sitesBefore[id] || sitesBefore[id].clearing?.cut !== sitesAfter[id].clearing?.cut) this.drawOnMap(this.constructionTiles(id, 'site', sitesAfter[id]));
    for (const id of Object.keys(sitesBefore)) if (!sitesAfter[id] && !doneAfter[id]) this.drawOnMap(this.constructionTiles(id, 'empty'));
  }

  /**
   * The tiles of a building on a plot, as world tiles and map characters:
   * finished, going up (a fenced site), or not there (as the map first had it).
   */
  private constructionTiles(id: string, state: 'done' | 'site' | 'empty', site?: BuildingSite): { x: number; y: number; ch: string }[] {
    // Floors on a high-rise don't change the ground (how they look comes later).
    if (readFloorsSiteId(id) || readFloorUnitId(id)) return [];
    const { x, y, rows } = state === 'done' ? plotBuildingTiles(id) : state === 'site' ? (site && beingCleared(site) ? clearingTiles(id, site.clearing!.cut) : plotSiteTiles(id)) : emptyPlotTiles(id);
    return rows.flatMap((row, dy) => [...row].map((ch, dx) => ({ x: x + dx, y: y + dy, ch })));
  }

  /** Puts tiles into the tile grid. */
  private drawOnGrid(tiles: readonly { x: number; y: number; ch: string }[]): void {
    for (const { x, y, ch } of tiles) this.grid[y][x] = parseAsciiMap([ch])[0][0];
  }

  /** Puts tiles into the grid and on the map, moving the player out of anything solid that went up around them. */
  private drawOnMap(tiles: readonly { x: number; y: number; ch: string }[]): void {
    this.drawOnGrid(tiles);
    for (const { x, y } of tiles) this.ground.putTileAt(this.grid[y][x], x, y);
    const here = this.playerTile();
    const solid = (tx: number, ty: number) => this.grid[ty]?.[tx] === undefined || SOLID_TILES.includes(this.grid[ty][tx]);
    if (!solid(here.x, here.y)) return;
    for (let r = 1; r <= 20; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || solid(here.x + dx, here.y + dy)) continue;
          this.player.setPosition((here.x + dx + 0.5) * TILE_SIZE, (here.y + dy + 0.5) * TILE_SIZE);
          return;
        }
      }
    }
  }

  /** The party creature at `index` unleashes its big move around the player. */
  private usePower(index: number): void {
    const creature = this.playerState.party[index];
    const move = creature && outsideBattleMove(creature);
    if (!move) return;

    const feet = this.player.feetCenter;
    const center = { x: Math.floor(feet.x / TILE_SIZE), y: Math.floor(feet.y / TILE_SIZE) };
    // (While the story has roads closed, the trees round a town hold: no blasting a way out beside a roadblock.)
    const result = blast(this.grid, center, creature, (tile) => isInRanch(tile) || (edgesHold(this.story) && onTownEdge(tile)));
    this.grid = result.grid;
    if (result.changes.length > 0) this.findClosedRoads();
    this.scars = [...this.scars, ...scarsFrom(result.changes, this.world.day)];
    // Each element has its own look (fire, flood, quake, tornado); the destroyed tiles show as the animation reaches them.
    playPowerEffect(this, move.type, {
      center: this.player.feetCenter,
      radiusTiles: blastRadius(creature),
      destroyed: result.changes,
      showDestroyed: ({ x, y }) => this.ground.putTileAt(this.grid[y][x], x, y),
    });
    const name = getSpecies(creature.speciesId).name;
    const count = result.changes.length;
    this.ui.showNotice(
      count > 0
        ? `${name} used ${move.name}! ${count} ${count === 1 ? 'thing was' : 'things were'} destroyed.`
        : `${name} used ${move.name}... but nothing nearby was weak enough to break.`,
    );
    if (count > 0) {
      // Businesses caught in the blast are wrecked: shut until repaired.
      const reach = blastRadius(creature) + 1;
      // (And any business whose walls it broke, however far its door: rubble walls mean a wrecked building, 2026-12-13.)
      const hit = Object.values(this.world.markets)
        .filter((m) => {
          const building = buildingById(m.buildingId);
          const door = building.door;
          return Math.max(Math.abs(door.x - center.x), Math.abs(door.y - center.y)) <= reach || wallsBroken(building, result.changes);
        })
        .map((m) => m.id)
        .sort();
      if (hit.length > 0) {
        const officerId = this.watchingOfficer();
        const wrecked = wreckBusinesses(this.world, hit);
        this.world = wrecked.world;
        this.seenBy(officerId, wrecked.events);
        const which = hit.map((id) => `${this.shortNameOf(this.world.markets[id].ownerId)}'s ${businessWord(id)}`).join(', ');
        this.ui.showNotice(`${name} used ${move.name}! It wrecked ${which}.`);
        this.afterPlayerAction();
      }
    }
    if (flattenedTown(this.world, result.changes, this.townHere())) this.badges = tally(this.badges, 'townsFlattened');
    this.checkBadges();
    this.subplots.blast(center, blastRadius(creature));
    this.saveNow();
    if (count > 0) this.panicNearby(blastRadius(creature));
  }

  /**
   * After the player's creature has torn up the street, the owner of the
   * nearest business (within `PANIC_REACH` tiles beyond the blast) comes
   * running, super fast, and pays up as if extorted (the user's idea,
   * 2026-12-03). Only someone who would pay: not the player's own, not
   * their gang's, not someone squeezed in the last few days.
   */
  private panicNearby(radius: number): void {
    if (this.panicking || this.conversation) return;
    const here = this.playerTile();
    const reach = radius + PANIC_REACH;
    let best: { npc: NpcSprite; marketId: string; distance: number } | null = null;
    for (const market of Object.values(this.world.markets)) {
      if (market.ownerId === PLAYER_ID) continue;
      const npc = this.npcs.find((n) => n.definition.id === market.ownerId);
      if (!npc || this.gangVisits.isBusy(npc) || this.storyStaging.isBusy(npc)) continue;
      const door = buildingById(market.buildingId).door;
      const distance = Math.max(Math.abs(door.x - here.x), Math.abs(door.y - here.y));
      if (distance > reach || (best && distance >= best.distance)) continue;
      // Would they pay? (Try it on a copy of the world: nothing is kept.)
      if (!extort(this.world, market.id).outcome.done) continue;
      best = { npc, marketId: market.id, distance };
    }
    if (!best) return;
    const { npc, marketId } = best;
    this.panicking = npc;
    this.player.move(null);
    if (npc.isIndoors) {
      // Out through their door.
      const door = buildingById(this.world.markets[marketId].buildingId).door;
      npc.comeOutdoors();
      (npc.body as Phaser.Physics.Arcade.Body).reset((door.x + 0.5) * TILE_SIZE, (door.y + 1.5) * TILE_SIZE);
    }
    npc.halt();
    this.dashOver(npc, () => this.panicPays(npc, marketId));
  }

  /** Someone runs right up to the player. */
  private dashOver(npc: NpcSprite, arrived: () => void): void {
    // Right up to the player, as fast as their legs will go (straight there: it's an emergency).
    const from = { x: npc.x, y: npc.y };
    // (To whichever side of them is clear, not into a tree.)
    const here = this.playerTile();
    const side = [[0, 1], [1, 0], [-1, 0], [0, -1]].find(([dx, dy]) => !SOLID_TILES.includes(this.grid[here.y + dy]?.[here.x + dx] ?? TILE.TREE)) ?? [0, 1];
    const to = { x: this.player.x + side[0] * TILE_SIZE, y: this.player.y + side[1] * TILE_SIZE };
    npc.face(directionToward(from, to));
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: Math.min(900, 120 + Math.hypot(to.x - from.x, to.y - from.y) * 2),
      ease: 'Quad.in',
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0;
        (npc.body as Phaser.Physics.Arcade.Body).reset(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
        npc.setDepth(npc.y);
      },
      onComplete: arrived,
    });
  }

  // --- the police see the player at it (simulation/playerPolice.ts) ---

  /** An officer who can see this spot (the player's, unless given): out of doors, close by, nothing in the way. The nearest one. */
  private watchingOfficer(at: { x: number; y: number } = this.playerTile()): string | null {
    const far = (npc: NpcSprite) => Math.hypot(npc.tile.x - at.x, npc.tile.y - at.y);
    const watching = this.npcs
      .filter((npc) => this.world.officers[npc.definition.id] && !npc.isIndoors && !this.storyStaging.isBusy(npc) && inSight(this.grid, npc.tile, at))
      .sort((a, b) => far(a) - far(b));
    return watching[0]?.definition.id ?? null;
  }

  /** The player has just done this with an officer looking on (or nobody: then nobody knows). */
  private seenBy(officerId: string | null, events: readonly WorldEvent[]): void {
    if (officerId) this.caught = caughtDoing(events, officerId, this.nearestTown()) ?? this.caught;
  }

  /** Once everyone has finished speaking, the officer runs over. */
  private officerStepsIn(): void {
    if (!this.caught || this.conversation || this.panicking || this.inBattle || this.riding || this.naming || this.storyStaging.isPlaying || this.subplots.isSpeaking) return;
    const caught = this.caught;
    const npc = this.npcs.find((n) => n.definition.id === caught.officerId);
    if (!npc || npc.isIndoors || this.gangVisits.isBusy(npc)) {
      this.caught = null;
      return;
    }
    this.panicking = npc;
    this.player.move(null);
    npc.halt();
    this.dashOver(npc, () => {
      this.panicking = null;
      npc.face(directionToward(npc.feetCenter, this.player.feetCenter));
      if (isInPocket(this.world, caught.officerId)) return this.officerSays([POLICE_LINES.pocket], true);
      this.officerSays(haltLines(this.world, caught), false, haltChoices(this.world, caught, this.canFight()));
    });
  }

  private canFight(): boolean {
    return this.playerState.party.some((c) => !isKnockedOut(c));
  }

  private officerSays(lines: string[], over: boolean, choices: ChoiceOption[] = []): void {
    const npc = this.npcs.find((n) => n.definition.id === this.caught?.officerId);
    this.conversation = {
      kind: choices.length > 0 ? 'story-choice' : 'talk',
      npc: npc ?? null,
      speaker: npc?.definition.name ?? 'Officer',
      subtitle: npc ? this.subtitleFor(npc) : 'Police',
      dialogue: new Conversation(lines, choices),
      heals: false,
    };
    if (over) this.caught = null;
    this.ui.setPrompt(null);
    this.showCurrentLine();
  }

  private onPoliceChoice(answer: string): void {
    const { caught } = this;
    if (!caught) return;
    if (answer === 'bribe') {
      const offered = offerBribe(this.world, caught);
      this.world = offered.world;
      this.afterPlayerAction();
      if (offered.taken) return this.officerSays([POLICE_LINES.bribed], true);
      return this.officerSays([POLICE_LINES.refused], false, haltChoices(this.world, caught, this.canFight(), true));
    }
    if (answer !== 'fight') return this.ownUpTo(caught, []);
    const team = officersTeam(this.world, caught.officerId, this.playerState.party);
    this.fightGang(team, this.shortNameOf(caught.officerId), (won, after) => {
      this.world = afterOfficerFight(this.world, caught, won, team, after);
      if (!won) return this.ownUpTo(caught, [POLICE_LINES.won]);
      this.afterPlayerAction();
      this.officerSays([POLICE_LINES.beaten], true);
    });
  }

  private ownUpTo(caught: Caught, first: string[]): void {
    const { world, returned, fine } = ownUp(this.world, caught);
    this.world = world;
    this.afterPlayerAction();
    this.officerSays([...first, ownedUpLines(returned, fine)], true);
  }

  /** A gang is about to rob or wreck a place with an officer standing in view of its door: they see it, and today plays out again with them there. */
  private officerSeesVisit(script: VisitScript): boolean {
    if (!script.lines.some((l) => l.effect) || script.officerId || this.world.seenToday?.[script.marketId]) return false;
    const officerId = this.watchingOfficer(buildingById(script.buildingId).door);
    if (!officerId || this.world.people[officerId]?.townId !== buildingById(script.buildingId).townId) return false;
    this.world = { ...this.world, seenToday: { ...this.world.seenToday, [script.marketId]: officerId } };
    this.planTodaysVisits();
    return true;
  }

  /** The panicked owner pays up and says so. */
  private panicPays(npc: NpcSprite, marketId: string): void {
    this.panicking = null;
    npc.face(directionToward(npc.feetCenter, this.player.feetCenter));
    const result = extort(this.world, marketId);
    this.world = result.world;
    // (Paid because of what an officer saw the player do: that goes back too.)
    const paid = this.caught && caughtDoing(result.events, this.caught.officerId, this.caught.townId);
    if (this.caught && paid) this.caught = { ...this.caught, loot: [...this.caught.loot, ...paid.loot] };
    this.conversation = {
      kind: 'talk',
      npc,
      speaker: npc.definition.name,
      subtitle: this.subtitleFor(npc),
      dialogue: new Conversation(panicLines(result.outcome)),
      heals: false,
    };
    this.ui.setPrompt(null);
    this.showCurrentLine();
    if (result.outcome.done) this.afterPlayerAction();
  }

  /** The town the player is standing in, or null on the road between towns. */
  /** The town the vet is counted from: the one the player is in, or else the one whose edge is nearest. */
  private vetFrom(): string | null {
    const town = this.townHere();
    if (town) return town;
    const here = this.playerTile();
    let best: { id: string; distance: number } | null = null;
    for (const piece of WORLD_LAYOUT) {
      if (!TOWNS[piece.id]) continue;
      const dx = Math.max(piece.at.x - here.x, 0, here.x - (piece.at.x + piece.rows[0].length - 1));
      const dy = Math.max(piece.at.y - here.y, 0, here.y - (piece.at.y + piece.rows.length - 1));
      const distance = dx + dy;
      if (!best || distance < best.distance) best = { id: piece.id, distance };
    }
    return best?.id ?? null;
  }

  /** With a second council seat won, the campaign menu asks which to keep (one seat at a time), until the player picks. */
  private askWhichSeat(): void {
    if (this.conversation || this.inBattle || this.storyStaging.isPlaying || this.rivalMenuOpen) return;
    if (playerSeats(this.world).length < 2) return;
    this.player.move(null);
    this.openCampaignMenu('Election results are in!');
  }

  /** When the last creature standing is knocked out (outside a battle), a hint that the vet can be reached from the creatures panel. */
  private warnIfPartyDown(): void {
    if (this.inBattle) return;
    const party = this.world.people[PLAYER_ID]?.creatures ?? [];
    const down = party.length > 0 && party.every(isKnockedOut);
    // (After the Colosseum the researcher is on their way to heal everyone, free: no need to pay a vet.)
    const helpComing = isDone(this.story, COLOSSEUM_BEATS.lost) && !isDone(this.story, COLOSSEUM_BEATS.comfort);
    if (down && !this.partyWasDown && !helpComing) {
      this.ui.showNotice('All your creatures are knocked out! Press C, then V, to send them to the nearest vet (or to Marta, if no vet is open). The farther away, the more it costs.', 9000);
    }
    this.partyWasDown = down;
  }

  private townHere(): string | null {
    const here = this.playerTile();
    return (
      WORLD_LAYOUT.find(
        (piece) => TOWNS[piece.id] && here.x >= piece.at.x && here.x < piece.at.x + piece.rows[0].length && here.y >= piece.at.y && here.y < piece.at.y + piece.rows.length,
      )?.id ?? null
    );
  }

  /** The name of the town or reserve the player is standing in, or null on the road between them. */
  private placeHere(): string | null {
    const here = this.playerTile();
    const piece = [...WORLD_LAYOUT, ...RESERVE_LAYOUT].find(
      (p) => here.x >= p.at.x && here.x < p.at.x + p.rows[0].length && here.y >= p.at.y && here.y < p.at.y + p.rows.length,
    );
    if (!piece) return null;
    return TOWNS[piece.id]?.name ?? RESERVES.find((r) => r.id === piece.id)?.name ?? null;
  }

  /** Welcomes the player on the banner when they walk into a town or reserve (once per visit). */
  private announcePlace(): void {
    if (this.riding) return;
    const name = this.placeHere();
    if (name === this.lastPlace) return;
    this.lastPlace = name;
    if (name) this.ui.showPlace(`Welcome to ${name}`);
  }

  /** The media companies the player can pay to clean up their name, from the county they're in. */
  private openMediaMenu(note?: string): void {
    const menu = mediaMenu(this.world, this.townHere() ?? this.world.people[PLAYER_ID].townId);
    if (!menu) {
      this.ui.showNotice("There's no media company in this county yet. Someone will open one once enough people have bad names.");
      return;
    }
    this.openMenu('media', 'Clean your image', note ? `${note} ${menu.line}` : menu.line, menu.choices);
  }

  /** The player pays a media company to clean up their name. */
  private cleanName(marketId: string): void {
    const result = cleanPlayerName(this.world, marketId);
    const reply = mediaReply(this.world, marketId, result.outcome);
    if (result.outcome.done) {
      this.world = result.world;
      this.afterPlayerAction();
      this.ui.showNotice(reply, 6000);
      return;
    }
    if (result.outcome.reason === 'clean-already') this.ui.showNotice(reply, 4000);
    else this.openMediaMenu(reply);
  }

  /** The buildings for sale in a town, a page at a time. */
  private openBuildingList(townId: string, page: number, note?: string): void {
    const menu = buildingList(this.world, townId, page);
    if (!menu) {
      this.ui.showNotice(`Nothing's for sale in ${TOWNS[townId]?.name ?? 'this town'} right now.`);
      return;
    }
    this.openMenu('prop', 'Buy a building', note ? `${note} ${menu.line}` : menu.line, menu.choices);
  }

  /** The player's buildings, a page at a time. */
  /** The building whose door the player is at (beside it, in the town they're in): a shop, farm, warehouse or other business, or an empty storefront. Homes aren't walked up to. */
  private buildingAtDoor(): WorldBuilding | null {
    const town = this.townHere();
    if (!town) return null;
    const here = this.playerTile();
    return (
      buildingsInWorld(town, this.world.built ?? {}).find(
        (b) =>
          Math.abs(b.door.x - here.x) <= 1 &&
          Math.abs(b.door.y - here.y) <= 1 &&
          // (A home's door only matters once it has floors on top, or could: nobody knocks for nothing.)
          (b.kind === 'home' ? b.floor === undefined && !this.traceHere() && (highRiseOf(this.world, b.id) !== null || canOnlyGrowUp(this.world, town)) : isOpenableBuilding(b.kind) || this.hasBusiness(b.id)),
      ) ?? null
    );
  }

  /** The empty plot the player stands on in the town they're in, if any (see simulation/playerDevelop.ts). */
  private plotHere(): { townId: string; plotIndex: number } | null {
    const townId = this.townHere();
    if (!townId) return null;
    const plotIndex = plotAt(this.world, townId, this.playerTile());
    return plotIndex === null ? null : { townId, plotIndex };
  }

  /** The develop menu on an empty plot: a home or a storefront. */
  private openPlotMenu(townId: string, plotIndex: number): void {
    const menu = plotMenu(this.world, townId, plotIndex);
    this.openMenu('prop', 'Empty plot', menu.line, menu.choices);
  }

  /** The player picked something in the develop menus. */
  private onDevelopChoice(choice: DevelopChoice): void {
    switch (choice.kind) {
      case 'done':
        return;
      case 'plot':
        this.openPlotMenu(choice.townId, choice.plotIndex);
        return;
      case 'door': {
        const highRise = highRiseOf(this.world, choice.buildingId);
        if (highRise) this.openFloorsMenu(highRise, 0);
        else if (buildingById(choice.buildingId).kind === 'home') this.openHomeMenu(choice.buildingId);
        else if (this.hasBusiness(choice.buildingId)) this.openDoorMenu(choice.buildingId);
        else this.openStorefrontMenu(choice.buildingId);
        return;
      }
      case 'woods': {
        const menu = woodsMenu(this.world, choice.companyId);
        this.openMenu('prop', 'Clear some land', menu.line, menu.choices);
        return;
      }
      case 'firms': {
        const menu = firmsMenu(this.world, choice.target);
        this.openMenu('prop', 'Hire a builder', menu.line, menu.choices);
        return;
      }
      case 'start': {
        const result = startDevelopment(this.world, choice.target, choice.firmId);
        if (result.outcome.done) {
          const before = this.world;
          this.world = result.world;
          this.showConstruction(before, this.world);
          this.afterPlayerAction();
        }
        this.ui.showNotice(developReply(this.world, result.outcome), 7000);
        return;
      }
    }
  }

  private hasBusiness(buildingId: string): boolean {
    return Object.values(this.world.markets).some((m) => m.buildingId === buildingId);
  }

  /** Whether someone can be spoken to right now: drawn on screen and out of doors. */
  private canTalkTo(personId: string): boolean {
    const npc = this.npcs.find((n) => n.definition.id === personId);
    return npc !== undefined && !npc.isIndoors;
  }

  /** The prompt at a building's door. */
  private doorPrompt(building: WorldBuilding): string {
    const floors = floorsOf(building.id, this.world.built ?? {});
    if (floors > 1) return `Space  Visit the building (${floors} floors)`;
    if (building.kind === 'home') return 'Space  Look over this home';
    const market = Object.values(this.world.markets).find((m) => m.buildingId === building.id);
    return market ? `Space  Visit the ${kindInfo(market).name}` : `Space  Open or buy this empty ${emptyBuildingName(building.id)}`;
  }

  /** The menu at an empty storefront: open a business here, or buy the building. */
  private openStorefrontMenu(buildingId: string, note?: string): void {
    const menu = storefrontMenu(this.world, buildingId);
    this.openMenu('prop', `Empty ${emptyBuildingName(buildingId)}`, note ? `${note} ${menu.line}` : menu.line, menu.choices);
  }

  /** A high-rise's floors: every storefront and home in it, a page at a time. */
  private openFloorsMenu(baseId: string, page: number): void {
    const menu = floorsMenu(this.world, baseId, page);
    this.openMenu('prop', 'High-rise', menu.line, menu.choices);
  }

  /** A home in a high-rise: who lives there, who owns it, and buying it. */
  private openHomeMenu(buildingId: string): void {
    const menu = homeMenu(this.world, buildingId);
    this.openMenu('prop', 'Home', menu.line, menu.choices);
  }

  /** The menu at a business's door: talk to its owner or its building's owner, buy the building. */
  private openDoorMenu(buildingId: string, note?: string): void {
    const menu = doorMenu(this.world, buildingId, (personId) => this.canTalkTo(personId));
    this.openMenu('prop', 'Business', note ? `${note} ${menu.line}` : menu.line, menu.choices);
  }

  /** The player picked something at a storefront or a business's door. */
  private onStorefrontChoice(choice: StorefrontChoice): void {
    switch (choice.kind) {
      case 'done':
        return;
      case 'service':
        this.useDoorService(choice.service);
        return;
      case 'menu':
        if (buildingById(choice.buildingId).kind === 'home') this.openHomeMenu(choice.buildingId);
        else if (this.hasBusiness(choice.buildingId)) this.openDoorMenu(choice.buildingId);
        else this.openStorefrontMenu(choice.buildingId);
        return;
      case 'floors':
        this.openFloorsMenu(choice.buildingId, choice.page);
        return;
      case 'home':
        this.openHomeMenu(choice.buildingId);
        return;
      case 'talk': {
        const npc = this.npcs.find((n) => n.definition.id === choice.personId);
        if (npc && !npc.isIndoors) this.openApproach(npc);
        else this.ui.showNotice(`${this.world.people[choice.personId] ? knownAs(this.world.people[choice.personId]) : 'They'} isn't out right now.`);
        return;
      }
      case 'knock': {
        const who = this.world.people[choice.personId] ? knownAs(this.world.people[choice.personId]) : 'Someone';
        this.ui.showNotice(`${who} calls down from upstairs: "Not now. Come back later."`, 5000);
        return;
      }
      case 'pay-menu': {
        const menu = businessPayMenu(this.world, choice.marketId, choice.share);
        this.openMenu('prop', 'Buy a business', menu.line, menu.choices);
        return;
      }
      case 'term-menu': {
        const menu = businessTermMenu(this.world, choice.marketId, choice.share, choice.downPercent);
        this.openMenu('prop', 'Buy a business', menu.line, menu.choices);
        return;
      }
      case 'cash': {
        const result = choice.share ? buyShare(this.world, choice.marketId) : buyBusiness(this.world, choice.marketId);
        if (result.outcome.done) {
          this.world = result.world;
          this.afterPlayerAction();
        }
        this.ui.showNotice(buyReplyLines(result.outcome, choice.marketId, choice.share).join(' '), 6000);
        return;
      }
      case 'loan': {
        const result = buyOnLoan(this.world, choice.marketId, choice.share, choice.downPercent, choice.termDays);
        if (result.outcome.done) {
          this.world = result.world;
          this.afterPlayerAction();
        }
        this.ui.showNotice(loanReplyLines(result.outcome, choice.marketId, choice.share).join(' '), 6000);
        return;
      }
      case 'pay': {
        const menu = storefrontPayMenu(this.world, choice.buildingId);
        if (menu) this.openMenu('prop', 'Buy a building', menu.line, menu.choices);
        else this.ui.showNotice('That one is no longer for sale.');
        return;
      }
      case 'open-menu': {
        const menu = openingMenu(this.world, choice.buildingId);
        this.openMenu('prop', 'Open a business', menu.line, menu.choices);
        return;
      }
      case 'open': {
        const result = openBusiness(this.world, choice.buildingId, choice.businessKind);
        const reply = openingReply(this.world, choice.buildingId, result.outcome);
        if (result.outcome.done) {
          this.world = result.world;
          this.afterPlayerAction();
          this.ui.showNotice(reply, 6000);
          return;
        }
        if (result.outcome.reason === 'not-empty') {
          this.ui.showNotice(reply, 5000);
          return;
        }
        const menu = openingMenu(this.world, choice.buildingId);
        this.openMenu('prop', 'Open a business', `${reply} ${menu.line}`, menu.choices);
        return;
      }
    }
  }

  private openMyBuildings(page: number): void {
    const menu = myBuildingsMenu(this.world, page);
    if (!menu) {
      this.ui.showNotice("You don't own any buildings. Press B, then P, to buy one.");
      return;
    }
    this.openMenu('prop', 'Your buildings', menu.line, menu.choices);
  }

  /** One of the player's buildings, with a note of what just happened. */
  private openMyBuilding(buildingId: string, note?: string): void {
    const menu = myBuildingMenu(this.world, buildingId);
    this.openMenu('prop', 'Your buildings', note ? `${note} ${menu.line}` : menu.line, menu.choices);
  }

  /** The player picked something in the building menus. */
  private onBuildingChoice(choice: BuildingChoice): void {
    switch (choice.kind) {
      case 'done':
        return;
      case 'mine':
        this.openMyBuildings(choice.page);
        return;
      case 'own':
        this.openMyBuilding(choice.buildingId);
        return;
      case 'sell-menu': {
        const menu = sellBuildingMenu(this.world, choice.buildingId);
        this.openMenu('prop', 'Sell a building', menu.line, menu.choices);
        return;
      }
      case 'sell':
      case 'take': {
        const buildingId = choice.kind === 'sell' ? choice.buildingId : this.world.buildingOffers?.[choice.offerId]?.buildingId;
        const result = choice.kind === 'sell' ? sellBuildingTo(this.world, choice.buildingId, choice.buyerId) : takeBuildingOffer(this.world, choice.offerId);
        const reply = buildingSaleReply(result.world, result.outcome);
        if (result.outcome.done) {
          this.world = result.world;
          this.afterPlayerAction();
          this.ui.showNotice(reply, 6000);
          return;
        }
        // Not sold: back to the sell menu, with why.
        if (buildingId && this.world.property[buildingId]?.ownerId === PLAYER_ID) {
          const menu = sellBuildingMenu(this.world, buildingId);
          this.openMenu('prop', 'Sell a building', `${reply} ${menu.line}`, menu.choices);
        } else this.ui.showNotice(reply, 5000);
        return;
      }
      case 'rent': {
        const result = setRent(this.world, choice.buildingId, choice.percent);
        if (result.world !== this.world) {
          this.world = result.world;
          this.afterPlayerAction();
        }
        this.openMyBuilding(choice.buildingId, rentReply(this.world, choice.buildingId, result.outcome));
        return;
      }
      case 'list':
        this.openBuildingList(choice.townId, choice.page);
        return;
      case 'pick': {
        const menu = buildingPayMenu(this.world, choice.buildingId);
        if (menu) this.openMenu('prop', 'Buy a building', menu.line, menu.choices);
        else this.openBuildingList(townOfBuilding(choice.buildingId), 0, "That one isn't for sale any more.");
        return;
      }
      case 'down': {
        const menu = buildingTermMenu(this.world, choice.buildingId, choice.downPercent);
        if (menu) this.openMenu('prop', 'Buy a building', menu.line, menu.choices);
        return;
      }
      case 'buy': {
        const result = buyBuilding(this.world, choice.buildingId, choice.downPercent, choice.termDays || undefined);
        const reply = buildingReply(this.world, choice.buildingId, result.outcome);
        if (result.outcome.done) {
          this.world = result.world;
          this.afterPlayerAction();
          this.ui.showNotice(reply, 6000);
          return;
        }
        // Not this way: back to how to pay, with the reason.
        const menu = buildingPayMenu(this.world, choice.buildingId);
        if (menu) this.openMenu('prop', 'Buy a building', `${reply} ${menu.line}`, menu.choices);
        else this.ui.showNotice(reply, 5000);
        return;
      }
    }
  }

  /** The running menu: which of the player's businesses to run. */
  private openRunMenu(): void {
    const menu = runMenu(this.world);
    if (!menu) {
      this.ui.showNotice("You don't own a business to run. Buy one (or lean on someone).");
      return;
    }
    this.openMenu('run', 'Run a business', menu.line, menu.choices);
  }

  /** One business's menu: how it's run, and what to change. */
  private openBusinessMenu(marketId: string, note?: string): void {
    if (this.world.markets[marketId]?.ownerId !== PLAYER_ID) {
      this.ui.showNotice("That isn't yours to run any more.");
      return;
    }
    const menu = businessMenu(this.world, marketId);
    this.openMenu('run', 'Run a business', note ? `${note} ${menu.line}` : menu.line, menu.choices);
  }

  /** The player picked something in the running menus; changes come back to the business's menu. */
  private onManageChoice(choice: ManageChoice): void {
    const before = this.world;
    let outcome: ManageOutcome | null = null;
    switch (choice.kind) {
      case 'done':
        return;
      case 'pick':
      case 'back':
        this.openBusinessMenu(choice.marketId);
        return;
      case 'price-menu': {
        const menu = priceMenu(this.world, choice.marketId);
        this.openMenu('run', 'Set the price', menu.line, menu.choices);
        return;
      }
      case 'wage-menu': {
        const menu = wageMenu(this.world, choice.marketId);
        this.openMenu('run', 'Set wages', menu.line, menu.choices);
        return;
      }
      case 'cut-menu': {
        const menu = cutMenu(this.world, choice.marketId);
        this.openMenu('run', 'Set the cut', menu.line, menu.choices);
        return;
      }
      case 'guard-menu': {
        const menu = guardMenu(this.world, choice.marketId);
        this.openMenu('run', 'Post a guard', menu.line, menu.choices);
        return;
      }
      case 'station':
      case 'recall': {
        const posted = choice.kind === 'station' ? stationGuard(this.world, choice.marketId, choice.source) : null;
        const home = choice.kind === 'recall' ? recallGuard(this.world, choice.marketId) : null;
        this.world = (posted ?? home)!.world;
        this.afterPlayerAction();
        this.openBusinessMenu(choice.marketId, posted ? stationReply(posted.creature, posted.refused) : home?.creature ? `Your ${getSpecies(home.creature.speciesId).name} comes home.` : undefined);
        return;
      }
      case 'cut':
        ({ world: this.world, outcome } = setCut(this.world, choice.marketId, choice.cut));
        break;
      case 'price':
        ({ world: this.world, outcome } = setPrice(this.world, choice.marketId, choice.price));
        break;
      case 'wage':
        ({ world: this.world, outcome } = setWage(this.world, choice.marketId, choice.wage));
        break;
      case 'hire':
        ({ world: this.world, outcome } = hireByHand(this.world, choice.marketId));
        break;
      case 'let-go':
        ({ world: this.world, outcome } = letGoByHand(this.world, choice.marketId));
        break;
      case 'manager-staffs':
        ({ world: this.world, outcome } = staffByManager(this.world, choice.marketId));
        break;
      case 'advertise':
        ({ world: this.world, outcome } = advertise(this.world, choice.marketId));
        break;
      case 'bankrupt-menu': {
        const menu = bankruptMenu(this.world, choice.marketId);
        this.openMenu('run', 'Declare bankruptcy', menu.line, menu.choices);
        return;
      }
      case 'bankrupt':
        ({ world: this.world, outcome } = declareBankruptcy(this.world, choice.marketId));
        break;
      case 'close-menu': {
        const menu = closeMenu(this.world, choice.marketId);
        this.openMenu('run', 'Close the business', menu.line, menu.choices);
        return;
      }
      case 'close':
        ({ world: this.world, outcome } = closeBusiness(this.world, choice.marketId));
        break;
    }
    if (this.world !== before) this.afterPlayerAction();
    this.openBusinessMenu(choice.marketId, outcome ? manageReply(this.world, choice, outcome) : undefined);
  }

  /** The sell menu: the player's businesses and shares, and offers for them. */
  private openSellMenu(): void {
    const menu = sellMenu(this.world);
    if (!menu) {
      this.ui.showNotice("You don't own anything to sell. Yet.");
      return;
    }
    this.openMenu('sell', 'Sell up', menu.line, menu.choices);
  }

  /** The player picked something in the sell menus. */
  private onSellChoice(choice: SellChoice): void {
    const before = this.world;
    switch (choice.kind) {
      case 'keep':
        return;
      case 'holding': {
        const menu = bidMenu(this.world, choice.marketId);
        if (!menu) this.ui.showNotice(noBidsLine(this.world, choice.marketId), 5000);
        else this.openMenu('sell', 'Sell up', menu.line, menu.choices);
        return;
      }
      case 'bid': {
        const result = sellTo(this.world, choice.marketId, choice.buyerId);
        this.world = result.world;
        this.ui.showNotice(sellReplyLine(this.world, before, choice.marketId, result.outcome), 6000);
        break;
      }
      case 'offer': {
        const marketId = this.world.offers?.[choice.offerId]?.marketId ?? '';
        const result = takeOffer(this.world, choice.offerId);
        this.world = result.world;
        this.ui.showNotice(sellReplyLine(this.world, before, marketId, result.outcome), 6000);
        break;
      }
    }
    if (this.world !== before) this.afterPlayerAction();
  }

  /** Opens a menu-style dialogue with no NPC. */
  private openMenu(kind: ConversationState['kind'], speaker: string, line: string, choices: ChoiceOption[]): void {
    this.player.move(null);
    this.ui.setPrompt(null);
    this.conversation = { kind, npc: null, speaker, subtitle: '', dialogue: new Conversation([line], choices), heals: false };
    this.showCurrentLine();
  }

  private openGameMenu(): void {
    this.openMenu('menu', 'Game menu', `${this.world.economy === 'real-america' ? 'Real America: a coin is $1. ' : ''}Your game saves automatically. What would you like to do?`, [
      { id: 'save-copy', label: 'Keep a copy of this game' },
      { id: 'load-menu', label: 'Load a saved game' },
      { id: 'delete-menu', label: 'Delete a saved game' },
      { id: 'export', label: 'Export a backup file' },
      { id: 'import', label: 'Import a backup file' },
      { id: 'new-game', label: 'Start a new game' },
      { id: CANCEL, label: 'Back to the game' },
    ]);
  }

  /** The saved games as a menu, to load one or to delete one. */
  private async openSavedGamesMenu(action: 'load' | 'delete'): Promise<void> {
    const saved = this.store ? await this.store.listCopies().catch(() => []) : [];
    // Reading the list takes a moment; leave the player be if they've started something else in it.
    if (this.conversation || this.inBattle) return;
    const line =
      saved.length > 0
        ? action === 'load'
          ? 'Load which saved game? The game you are playing now is kept first.'
          : 'Delete which saved game? This cannot be undone.'
        : 'There are no kept copies yet. Keep a copy of this game to make one.';
    // The autosave is the game being played, so it's shown but can't be loaded or deleted from here.
    const current = { id: 'current-game', label: `Playing now (autosaved): ${savedGameLabel(this.buildSave())}` };
    const choices = [current, ...saved.map((g) => ({ id: `${action}:${g.id}`, label: g.label })), { id: 'game-menu', label: 'Back' }];
    this.openMenu('menu', 'Saved games', line, choices);
  }

  /** Keeps a copy of the game being played, without changing it. */
  private async keepCopy(store: GameStore): Promise<void> {
    const info = await store.keepCopy(this.buildSave());
    this.ui.showNotice(info ? `Kept a copy: ${info.label}.` : "The copy couldn't be kept. Your browser's storage may be full.", 5000);
  }

  /** Keeps the game being played, then starts the chosen saved game from where it was kept. */
  private async loadSavedGame(store: GameStore, id: string): Promise<void> {
    const picked = await store.readCopy(id);
    if (picked.status !== 'loaded') {
      this.ui.showNotice("That saved game couldn't be loaded.", 5000);
      return;
    }
    // Loading must never lose progress, so the current game is kept before it is replaced.
    if (!(await store.keepCopy(this.buildSave()))) {
      this.ui.showNotice("The game you're playing couldn't be kept, so nothing was loaded. Your browser's storage may be full.", 6000);
      return;
    }
    if (!(await this.replaceGame((s) => saveGame(s, picked.save)))) {
      this.ui.showNotice("The saved game couldn't be loaded because the browser won't store it.", 6000);
    }
  }

  /** Keeps the current game, so starting over never loses it, then starts a new one. */
  private async startNewGame(store: GameStore): Promise<void> {
    if (!(await store.keepCopy(this.buildSave()))) {
      this.ui.showNotice("The current game couldn't be kept, so no new game was started. Your browser's storage may be full.", 6000);
      return;
    }
    const started = await this.replaceGame((s) => {
      deleteSave(s);
      return true;
    });
    if (!started) this.ui.showNotice("A new game couldn't be started because the browser won't store it.", 6000);
  }

  private onMenuChoice(id: string): void {
    if (id.startsWith('load:')) {
      void this.withStorage((store) => this.loadSavedGame(store, id.slice('load:'.length)));
      return;
    }
    if (id.startsWith('delete:')) {
      void this.withStorage(async (store) => {
        const deleted = await store.deleteCopy(id.slice('delete:'.length));
        this.ui.showNotice(deleted ? 'Deleted.' : "That saved game couldn't be deleted.", 3000);
        await this.openSavedGamesMenu('delete');
      });
      return;
    }
    switch (id) {
      case 'save-copy':
        void this.withStorage((store) => this.keepCopy(store));
        break;
      case 'load-menu':
        void this.openSavedGamesMenu('load');
        break;
      case 'delete-menu':
        void this.openSavedGamesMenu('delete');
        break;
      case 'game-menu':
      case 'current-game':
        this.openGameMenu();
        break;
      case 'export':
        downloadSave(this.buildSave());
        this.ui.showNotice('Backup downloaded. Keep the file somewhere safe.');
        break;
      case 'import':
        void this.importBackup();
        break;
      case 'new-game':
        this.openMenu('confirm-new-game', 'Start a new game?', 'Your current game is kept under Saved games, so you can load it again later.', [
          { id: CANCEL, label: 'No, keep playing' },
          { id: 'confirm-new-game', label: 'Yes, start over' },
        ]);
        break;
      case 'confirm-new-game':
        // (With storage blocked there's nothing to keep or clear: reloading is a new game.)
        if (!this.store) window.location.reload();
        else void this.withStorage((store) => this.startNewGame(store));
        break;
    }
  }

  /** Lets the player pick a backup file; if it's a valid save, loads it. */
  private async importBackup(): Promise<void> {
    const text = await pickSaveFile();
    if (text === null) return;
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      this.ui.showNotice("That file isn't a save file.", 5000);
      return;
    }
    const result = parseSave(raw);
    if (!result.ok) {
      this.ui.showNotice(`That backup can't be loaded: ${result.error}`, 6000);
      return;
    }
    if (!(await this.replaceGame((s) => saveGame(s, result.save)))) {
      this.ui.showNotice("The backup couldn't be loaded because the browser won't store it.", 6000);
    }
  }

  /**
   * Puts a new wild creature at the free tile of a spawn farthest from the
   * player (not the tile it was just beaten on, if it was).
   */
  private spawnWild(spawn: WildSpawn, avoid?: { x: number; y: number }): void {
    const taken = new Set(this.wildRoamers.filter((w) => w.spawn.id === spawn.id).map((w) => `${w.tile.x},${w.tile.y}`));
    const here = this.playerTile();
    const free = spawn.tiles.filter((t) => !taken.has(`${t.x},${t.y}`) && !(avoid && t.x === avoid.x && t.y === avoid.y));
    if (free.length === 0) return;
    const far = free.reduce((best, t) => (Math.abs(t.x - here.x) + Math.abs(t.y - here.y) > Math.abs(best.x - here.x) + Math.abs(best.y - here.y) ? t : best));
    this.putWild(spawn, far);
  }

  /** Puts a wild creature of a randomly picked kind, with its own level and attack, on a tile. */
  private putWild(spawn: WildSpawn, tile: { x: number; y: number }): void {
    const { level, attack } = wildStats(spawn);
    const swims = spawn.swimShare > 0 && Math.random() < spawn.swimShare;
    const wild = new WildCreatureSprite(this, spawn, pickWildSpecies(spawn), level, attack, tile, swims);
    const collider = this.physics.add.collider(this.player, wild, () => this.onBumpWild(wild));
    this.wildRoamers.push(wild);
    wild.once(Phaser.GameObjects.Events.DESTROY, () => {
      collider.destroy();
      this.wildRoamers = this.wildRoamers.filter((w) => w !== wild);
    });
  }

  private onBumpWild(wild: WildCreatureSprite): void {
    if (this.inBattle || this.conversation || this.game.loop.time < this.encounterCooldownUntil) return;
    // Only count bumps the player walks into, not the creature hopping against a player standing still.
    if (this.directionInput.current === null) return;
    if (!hasStarter(this.playerState)) {
      this.warn(`The wild ${wild.speciesName} hisses at you. Better not without a creature of your own.`);
      return;
    }
    const index = fighterIndex(this.playerState);
    if (index < 0) {
      const which = this.playerState.party.length === 1 ? `Your ${getSpecies(this.playerState.party[0].speciesId).name} is` : 'Your creatures are all';
      this.warn(`${which} too hurt to battle. Maybe Marta can help.`);
      return;
    }
    this.startBattle(wild, index);
  }

  private warn(text: string): void {
    this.ui.showNotice(text);
    this.encounterCooldownUntil = this.game.loop.time + ENCOUNTER_COOLDOWN_MS;
  }

  /** Starts a battle between the party creature at `index` and a wild creature. */
  private startBattle(wild: WildCreatureSprite, index: number): void {
    this.inBattle = true;
    this.directionInput.clear();
    this.player.move(null);
    this.ui.setPrompt(null);
    const opponent = wild.toCreature();
    const data: BattleSceneData = {
      ally: companionAlly(this.story, true),
      player: this.playerState.party[index],
      party: this.playerState.party,
      wild: opponent,
      canRecruit: !isPartyFull(this.playerState) || playerKennel(this.world) !== null,
      foods: Object.fromEntries(FOOD_IDS.map((f) => [f, countOf(this.world.people[PLAYER_ID].items, f)])),
      bag: this.world.people[PLAYER_ID].items,
      onEnd: (state, foodsUsed, itemsUsed) => this.endBattle(wild, state, opponent.health, foodsUsed, itemsUsed),
    };
    this.scene.pause();
    this.scene.launch('BattleScene', data);
  }

  private endBattle(wild: WildCreatureSprite, state: BattleState, wildHealthAtStart: number, foodsUsed: readonly FoodId[], itemsUsed: readonly ItemId[] = []): void {
    // Store foods put out are gone, eaten or not.
    for (const food of foodsUsed) this.world = usedItem(this.world, food);
    // Anything given in the fight is used up too.
    for (const item of itemsUsed) this.world = usedItem(this.world, item);
    // Every creature comes back as it ended the fight (any that were sent out took their knocks).
    this.playerState = { ...this.playerState, party: [...state.party] };
    this.learnFromBattle(state.active, state, wildHealthAtStart - state.wild.health);
    if (state.outcome === 'recruited') {
      // It joins as it is, hurt and all.
      if (!isPartyFull(this.playerState)) this.playerState = addToParty(this.playerState, state.wild);
      else {
        // A full party: it goes straight to the kennel.
        this.world = sendToKennel(this.world, state.wild) ?? this.world;
        this.ui.showNotice(`Your party is full, so the ${getSpecies(state.wild.speciesId).name} went to the kennel.`, 5000);
      }
    }
    if (state.outcome === 'won' || state.outcome === 'recruited') {
      const { spawn } = wild;
      const beatenAt = wild.tile;
      wild.destroy();
      this.time.delayedCall(spawn.respawnSeconds * 1000, () => this.spawnWild(spawn, beatenAt));
    }
    // Keys released during the battle were never seen by this scene.
    this.directionInput.clear();
    this.encounterCooldownUntil = this.game.loop.time + ENCOUNTER_COOLDOWN_MS;
    this.inBattle = false;
    this.scene.resume();
    this.saveNow();
  }

  /**
   * The party creature at `index` comes back from a battle as it ended; if it
   * won, it learns from the fight: 30% of the health it took from the opponent's creatures (see experience.ts).
   */
  private learnFromBattle(index: number, state: BattleState, damageDealt: number): void {
    let fighter = state.player;
    if (state.outcome === 'won') {
      const grown = gainExperience(fighter, experienceFor(damageDealt));
      fighter = grown.creature;
      const name = getSpecies(fighter.speciesId).name;
      if (grown.gained > 0) {
        this.ui.showNotice(
          grown.levelsGained > 0
            ? `${name} gained ${grown.gained} experience and grew to level ${fighter.level}!`
            : `${name} gained ${grown.gained} experience (${fighter.exp ?? 0}/${experienceToLevel(fighter.level)} to level ${fighter.level + 1}).`,
          5000,
        );
      }
    }
    this.playerState = updatePartyCreature(this.playerState, index, fighter);
  }

  // --- subplots (story/subplots.ts) ---

  private setUpSubplots(): void {
    this.subplots = new SubplotStage(this, SUBPLOTS, W_STORIES, {
      grid: () => this.grid,
      world: () => this.world,
      story: () => this.story,
      playerTile: () => this.playerTile(),
      facing: () => this.player.facing,
      townHere: () => this.townHere(),
      isQuiet: () =>
        // Once Marta's opening is over, and never in the middle of something the main story is doing.
        (this.story.chapter > 1 || isDone(this.story, OPENING_BEATS.sold)) &&
        this.playerState.party.length > 0 &&
        this.directionInput.current !== null &&
        !this.conversation &&
        !this.inBattle &&
        !this.naming &&
        !this.panicking &&
        !this.riding &&
        !this.rivalMenuOpen &&
        !this.storyStaging.isPlaying &&
        this.storyCastSprites.length === 0 &&
        this.patrols.length === 0 &&
        this.ledAway.length === 0,
      isBusy: () => !!this.conversation || !!this.naming || !!this.panicking || !!this.ui.openPopup || this.ui.isNewsOpen,
      goals: () => (this.objective?.targets ?? []).map((t) => ('tile' in t ? t.tile : buildingById(t.buildingId).door)),
      // (The rival and the rest of the main story's cast have their own parts to play.)
      maySpare: (id) => id !== RIVAL_ID && id !== this.guide?.definition.id && id !== RESEARCHER_ID && !STORY_CAST.some((c) => c.id === id) && !NPCS.some((def) => def.id === id),
      letGo: (npc) => this.stopDrawing(npc),
      nearestTown: () => this.nearestTown(),
      bring: (id, near) => {
        // (Marta and the other hand-written characters belong to the main story.)
        if (NPCS.some((def) => def.id === id)) return null;
        const drawn = () => this.npcs.find((npc) => npc.definition.id === id);
        if (!drawn()) this.draw([id], () => near);
        const npc = drawn();
        return npc && !this.gangVisits.isBusy(npc) && !this.storyStaging.isBusy(npc) ? npc : null;
      },
      onEnding: (subplot, part, ending, cast, creature, fill) => {
        this.story = part
          ? afterBeat(this.story, part.tale, part.beat, ending, cast, creature, this.world.day)
          : rememberSubplot(this.story, subplot.id, this.world.day, ending.id);
        const { world, paid } = applyEffects(this.world, ending.effects ?? {}, cast, creature);
        // (Read first: somebody named in it may not be about afterwards.)
        const notice = ending.notice && fill(ending.notice);
        this.world = world;
        if (ending.effects?.settles && ending.id !== 'ignored') this.badges = tally(this.badges, ending.effects.settles === 'gave-in' ? 'gaveIn' : 'heldOut');
        this.checkBadges();
        if (notice && !(ending.effects?.pays && paid === 0)) this.ui.showNotice(inMoney(notice).replaceAll('{paid}', String(paid)), 6000);
        this.refreshStatus();
        this.refreshBuildingLabels();
        this.saveNow();
      },
    });
  }

  /** The player steps into the subplot in front of them. */
  private stepIntoSubplot(): void {
    const asked = this.subplots.question(this.playerState.party.some((c) => !isKnockedOut(c)), savingsOf(this.world, PLAYER_ID));
    if (!asked) return;
    const choices = [...asked.options.map((o) => ({ id: `subplot:${o.id}`, label: inMoney(o.label) })), { id: 'subplot:leave', label: 'Leave them to it' }];
    this.openMenu('story-choice', 'Step in?', asked.line, choices);
  }

  private onSubplotChoice(id: string): void {
    const next = this.subplots.choose(id);
    if (next) this.startSubplotFight(next.fight, next.wild, next.against);
  }

  private startSubplotFight(fight: Fight, wild: Creature | null, against: string | undefined): void {
    const lead = this.playerState.party.findIndex((c) => !isKnockedOut(c));
    const team = fight.foes ? foesFor(fight.foes, this.playerState.party) : wild ? [wild] : [];
    if (lead < 0 || team.length === 0) {
      this.subplots.afterFight(fight, 'lost');
      return;
    }
    const teamHealth = team.reduce((sum, c) => sum + c.health, 0);
    const canCatch = !!fight.canCatch && (!isPartyFull(this.playerState) || playerKennel(this.world) !== null);
    this.inBattle = true;
    this.directionInput.clear();
    this.player.move(null);
    this.ui.setPrompt(null);
    const data: BattleSceneData = {
      ally: companionAlly(this.story, !fight.foes),
      player: this.playerState.party[lead],
      party: this.playerState.party,
      wild: team[0],
      ...(fight.foes ? { foes: team, trainer: true, ownerName: against } : {}),
      canRecruit: canCatch,
      foods: canCatch ? Object.fromEntries(FOOD_IDS.map((f) => [f, countOf(this.world.people[PLAYER_ID].items, f)])) : {},
      bag: this.world.people[PLAYER_ID].items,
      onEnd: (state, foodsUsed, itemsUsed) => {
        for (const food of foodsUsed) this.world = usedItem(this.world, food);
        for (const item of itemsUsed) this.world = usedItem(this.world, item);
        this.playerState = { ...this.playerState, party: [...state.party] };
        this.learnFromBattle(state.active, state, teamHealth - state.foes.reduce((sum, c) => sum + Math.max(0, c.health), 0));
        const caught = state.outcome === 'recruited';
        if (caught) {
          if (!isPartyFull(this.playerState)) this.playerState = addToParty(this.playerState, state.wild);
          else {
            this.world = sendToKennel(this.world, state.wild) ?? this.world;
            this.ui.showNotice(`Your party is full, so the ${getSpecies(state.wild.speciesId).name} went to the kennel.`, 5000);
          }
        }
        this.directionInput.clear();
        this.encounterCooldownUntil = this.game.loop.time + ENCOUNTER_COOLDOWN_MS;
        this.inBattle = false;
        this.scene.resume();
        const next = this.subplots.afterFight(fight, caught ? 'caught' : state.outcome === 'won' ? 'won' : 'lost');
        // The next one steps up, once they've had their say.
        const stepUp = (): void => {
          if (!next || !this.subplots.isFighting) return;
          if (this.inBattle) this.time.delayedCall(NEXT_FIGHT_MS, stepUp);
          else this.startSubplotFight(next.fight, null, next.against);
        };
        if (next) this.time.delayedCall(NEXT_FIGHT_MS, stepUp);
        this.saveNow();
      },
    };
    this.scene.pause();
    this.scene.launch('BattleScene', data);
  }

  // --- the road trainers (story/roadTrainers.ts) ---

  /** Puts the trainers the player hasn't beaten beside every road the story has reached (each road once a session). */
  private placeTrainers(): void {
    for (const road of TRAINER_ROADS) {
      if (this.trainerRoadsPlaced.has(road.id) || !road.isOpen(this.story)) continue;
      this.trainerRoadsPlaced.add(road.id);
      const waiting = new Set(trainersOnRoad(this.story, road).map((t) => t.id));
      if (waiting.size === 0) continue;
      const path = findPath(this.grid, gateOf(road.from.town, road.from.side), gateOf(road.to.town, road.to.side));
      if (!path) continue;
      const canStand = (t: { x: number; y: number }) => {
        const id = this.grid[t.y]?.[t.x];
        return id !== undefined && !SOLID_TILES.includes(id);
      };
      const spots = spotsBeside(path, road.trainers.length, canStand);
      road.trainers.forEach((trainer, i) => {
        if (!waiting.has(trainer.id) || !spots[i]) return;
        // Facing the road, so they see who's coming.
        const near = path.reduce((best, t) => (Math.hypot(t.x - spots[i].x, t.y - spots[i].y) < Math.hypot(best.x - spots[i].x, best.y - spots[i].y) ? t : best), path[0]);
        const facing = directionToward({ x: spots[i].x, y: spots[i].y }, { x: near.x, y: near.y });
        ensureCharacterTextures(this, trainer.id, trainer.appearance);
        const sprite = new NpcSprite(this, {
          id: trainer.id,
          name: trainer.name,
          occupation: trainer.occupation,
          home: spots[i],
          facing: near.x === spots[i].x && near.y === spots[i].y ? 'down' : facing,
          appearance: trainer.appearance,
          dialogue: { firstMeeting: trainer.challenge, returning: [] },
        });
        this.trainers.push({ trainer, sprite });
      });
    }
  }

  /** A trainer the player walks right up to challenges them, once, until the player has walked off again. */
  private watchForTrainers(): void {
    const here = this.playerTile();
    if (this.trainerJustMet) {
      const met = this.trainers.find((t) => t.trainer.id === this.trainerJustMet);
      if (!met || Math.max(Math.abs(met.sprite.tile.x - here.x), Math.abs(met.sprite.tile.y - here.y)) > TRAINER_FORGET_TILES) this.trainerJustMet = null;
    }
    if (this.conversation || this.inBattle || this.trainerJustMet) return;
    const near = this.trainers.find(({ trainer, sprite }) => Math.max(Math.abs(sprite.tile.x - here.x), Math.abs(sprite.tile.y - here.y)) <= TRAINER_SIGHT_TILES && this.mayChallenge(trainer.id));
    if (near) this.challenge(near.trainer, near.sprite);
  }

  /** The trainer challenges the player: a battle once their lines are read, or, if no creature of the player's can fight, a word to come back. */
  private challenge(trainer: RoadTrainer, sprite: NpcSprite): void {
    this.trainerJustMet = trainer.id;
    sprite.face(directionToward(sprite.feetCenter, this.player.feetCenter));
    const ready = this.playerState.party.some((c) => !isKnockedOut(c));
    this.conversation = {
      kind: 'talk',
      npc: sprite,
      speaker: trainer.name,
      subtitle: trainer.occupation,
      dialogue: new Conversation(ready ? trainer.challenge : [trainer.notReady]),
      heals: false,
      ...(ready ? { then: 'trainer-battle' as const, trainerId: trainer.id } : {}),
    };
    this.player.move(null);
    this.ui.setPrompt(null);
    this.showCurrentLine();
  }

  /** A battle with a road trainer's whole team, sent out one at a time. */
  private startTrainerBattle(trainerId: string): void {
    const met = this.storyFoe(trainerId);
    const lead = this.playerState.party.findIndex((c) => !isKnockedOut(c));
    if (!met || lead < 0) return;
    const team = teamOf(met.trainer);
    const teamHealth = team.reduce((sum, c) => sum + c.health, 0);
    this.inBattle = true;
    this.directionInput.clear();
    this.player.move(null);
    this.ui.setPrompt(null);
    const data: BattleSceneData = {
      player: this.playerState.party[lead],
      party: this.playerState.party,
      wild: team[0],
      foes: team,
      trainer: true,
      ownerName: met.trainer.name,
      // (Not in the Colosseum, where the researcher is in the stands, or on the ranch, where they only heal: with their help every fight there is a walkover.)
      ...(isTournamentFighter(trainerId) ? { arena: 'The Colosseum' } : isRanchHand(trainerId) ? {} : { ally: companionAlly(this.story, false) }),
      canRecruit: false,
      foods: {},
      bag: this.world.people[PLAYER_ID].items,
      // Granny Poppy juices her last creature as it comes out.
      ...(trainerId === GRANNY_ID ? { juice: { foe: team.length - 1, levelBefore: DUMPLING.levelBefore, lines: dumplingLines(this.story, this.character) } } : {}),
      onEnd: (state, _foods, itemsUsed) => this.endTrainerBattle(met.trainer, state, teamHealth, itemsUsed),
    };
    this.scene.pause();
    this.scene.launch('BattleScene', data);
  }

  /**
   * After a trainer's battle: the player's creatures come back as they ended
   * it, and the one fighting at the end learns from all the damage done. If
   * the player won, the trainer heals their creatures, pays up, and says a
   * last few lines before leaving the road for good.
   */
  private endTrainerBattle(trainer: RoadTrainer, state: BattleState, teamHealthAtStart: number, itemsUsed: readonly ItemId[]): void {
    for (const item of itemsUsed) this.world = usedItem(this.world, item);
    this.playerState = { ...this.playerState, party: [...state.party] };
    this.learnFromBattle(state.active, state, teamHealthAtStart - state.foes.reduce((sum, c) => sum + Math.max(0, c.health), 0));
    this.directionInput.clear();
    this.inBattle = false;
    this.scene.resume();
    if (trainer.id === DUCHESS.id) {
      this.endDuchessFight(state.outcome === 'won');
      this.saveNow();
      return;
    }
    if (isIslandGuard(trainer.id) || isOfficer(trainer.id)) {
      this.endPatrolFight(trainer, state.outcome === 'won');
      this.saveNow();
      return;
    }
    if (isIslandHost(trainer.id)) {
      this.endHostFight(trainer, state.outcome === 'won');
      this.saveNow();
      return;
    }
    if (isHallGuard(trainer.id) || isCrew(trainer.id) || isPresidentialGuard(trainer.id) || isRanchHand(trainer.id)) {
      this.endHallFight(trainer, state.outcome === 'won');
      this.saveNow();
      return;
    }
    if (isTournamentFighter(trainer.id)) {
      this.endTournamentRound(trainer, state.outcome === 'won');
      this.saveNow();
      return;
    }
    if (isSqueezeId(trainer.id)) {
      this.endSqueezeFight(trainer, state.outcome === 'won');
      this.saveNow();
      return;
    }
    if (isLegendGuard(trainer.id)) {
      this.endLegendGuardFight(trainer, state.outcome === 'won');
      this.saveNow();
      return;
    }
    if (isGangId(trainer.id)) {
      this.endGangFight(trainer, state.outcome === 'won');
      this.saveNow();
      return;
    }
    const met = this.trainers.find((t) => t.trainer.id === trainer.id);
    if (state.outcome === 'won' && met) {
      this.story = beatTrainer(this.story, trainer.id);
      this.playerState = healParty(this.playerState);
      // The prize comes from outside the world (see roadTrainers.ts): a few coins, once.
      const player = this.world.people[PLAYER_ID];
      this.world = { ...this.world, people: { ...this.world.people, [PLAYER_ID]: { ...player, bank: player.bank + trainer.prize } } };
      this.refreshStatus();
      this.conversation = {
        kind: 'talk',
        npc: met.sprite,
        speaker: trainer.name,
        subtitle: trainer.occupation,
        dialogue: new Conversation([...trainer.beaten, `(${trainer.name} paid you ${trainer.prize} coins and healed your creatures.)`]),
        heals: false,
        then: 'trainer-leaves',
        trainerId: trainer.id,
      };
      this.showCurrentLine();
    }
    this.saveNow();
  }

  /** A beaten trainer walks off the road for good: they fade away. */
  private seeTrainerOff(trainerId: string): void {
    const patrol = this.patrols.find((p) => p.trainer.id === trainerId);
    if (patrol) {
      this.patrols = this.patrols.filter((p) => p !== patrol);
      this.tweens.add({ targets: patrol.sprite, alpha: 0, duration: 600, onComplete: () => patrol.sprite.destroy() });
      return;
    }
    const met = this.trainers.find((t) => t.trainer.id === trainerId);
    if (!met) return;
    this.trainers = this.trainers.filter((t) => t !== met);
    this.tweens.add({ targets: met.sprite, alpha: 0, duration: 600, onComplete: () => met.sprite.destroy() });
    if (isHallGuard(trainerId) && guardsInTownHall(this.story).length === 0) {
      this.placeHallCast();
      this.ui.showNotice('The way to the back of Town Hall is clear. Something very large is growling back there.', 7000);
    }
  }

  /** A road trainer or one of Chapter 3's gang, by id, with their sprite. */
  private storyFoe(id: string): { trainer: RoadTrainer; sprite: NpcSprite } | undefined {
    const trainer = this.trainers.find((t) => t.trainer.id === id) ?? this.patrols.find((p) => p.trainer.id === id);
    if (trainer) return trainer;
    const duchess = id === DUCHESS.id ? this.hallCast.find((npc) => npc.definition.id === id) : undefined;
    if (duchess) return { trainer: DUCHESS, sprite: duchess };
    const guest = isIslandHost(id) ? this.guests.find((g) => g.definition.id === id) : undefined;
    if (guest) return { trainer: hostOf(groupOfHost(id).id)!, sprite: guest };
    const fighter = [...WEIR_WOLVES, ...JUICE_GANG, ...TOURNAMENT_FIGHTERS].find((f) => f.id === id);
    const sprite = this.storyCastSprites.find((g) => g.definition.id === id);
    return fighter && sprite ? { trainer: fighter, sprite } : undefined;
  }

  // --- Chapter 3 (story/makingConnections.ts) ---

  /** Draws the story-only characters asked for who aren't drawn yet, here. */
  private showStoryCast(ids: readonly string[], at: { x: number; y: number }): void {
    for (const id of ids) {
      const fighter = STORY_CAST.find((f) => f.id === id);
      if (!fighter || this.storyCastSprites.some((g) => g.definition.id === id)) continue;
      ensureCharacterTextures(this, fighter.id, fighter.appearance);
      this.storyCastSprites.push(
        new NpcSprite(this, {
          id: fighter.id,
          name: fighter.name,
          occupation: fighter.occupation,
          home: at,
          facing: 'down',
          appearance: fighter.appearance,
          dialogue: { firstMeeting: [], returning: [] },
        }),
      );
    }
  }

  /**
   * Chapter 3's hideout, between "Follow me" and the double-cross: the gang
   * stand outside it whenever the player is near enough to see, and the
   * councillor leads the player there, then stays. (The scene at the door
   * doesn't need them to have made it: it calls everyone over itself.)
   */
  private keepHideout(deltaMs: number): void {
    const cast = this.townHere() === CHAPTER_3_TOWN ? atTheHideout(this.world, this.story) : null;
    const here = this.playerTile();
    const door = cast && buildingById(cast.buildingId).door;
    const isWolf = (s: NpcSprite) => WEIR_WOLVES.some((f) => f.id === s.definition.id);
    if (this.storyStaging.isPlaying || this.conversation) return;
    if (!this.storyCastLeaving) {
      const seen = !!door && Math.hypot(door.x - here.x, door.y - here.y) <= HIDEOUT_SEEN_TILES;
      if (cast && door && seen) {
        const spots = spotsNear(door, this.grid);
        cast.gangIds.forEach((id, i) => {
          if (!this.storyCastSprites.some((s) => s.definition.id === id)) this.showStoryCast([id], spots[i + 1] ?? door);
        });
      } else if (this.storyCastSprites.some(isWolf) && (cast || this.story.chapter === 3)) {
        for (const sprite of this.storyCastSprites.filter(isWolf)) sprite.destroy();
        this.storyCastSprites = this.storyCastSprites.filter((s) => !isWolf(s));
      }
    }
    if (!cast || !door) {
      if (this.guide?.active) this.guide.halt();
      this.guide = null;
      return;
    }
    this.leadToHideout(cast.politicianId, cast.leading, door, deltaMs);
  }

  private leadToHideout(politicianId: string, leading: boolean, door: { x: number; y: number }, deltaMs: number): void {
    const here = this.playerTile();
    let guide = this.npcs.find((n) => n.definition.id === politicianId) ?? null;
    const looks = this.time.now - this.guideLookedAt >= STORY_CHECK_MS;
    if (!guide && leading && looks) {
      this.guideLookedAt = this.time.now;
      this.bringForStory([politicianId], here);
      guide = this.npcs.find((n) => n.definition.id === politicianId) ?? null;
    }
    if (guide && (this.gangVisits.isBusy(guide) || this.subplots.isInvolved(guide) || this.hitman.isInvolved(guide) || this.avenging.isInvolved(guide))) guide = null;
    if (guide !== this.guide) {
      this.guide = guide;
      // (They come over to the player first, wherever they'd got to.)
      this.guideStep = 'come-over';
      guide?.halt();
    }
    if (!guide) return;
    if (guide.isIndoors) guide.comeOutdoors();
    const spot = spotsNear(door, this.grid)[0] ?? door;
    const step = leading ? leadStep(guide.tile, here, spot, this.guideStep) : 'lead';
    if (step !== this.guideStep) {
      this.guideStep = step;
      guide.halt();
    }
    const there = guide.tile.x === spot.x && guide.tile.y === spot.y;
    if (step === 'wait' || (there && !guide.isWalking && step === 'lead')) {
      guide.face(directionToward(guide.feetCenter, this.player.feetCenter));
      return;
    }
    if (!guide.isWalking && looks) {
      this.guideLookedAt = this.time.now;
      const route = findPath(this.grid, guide.tile, step === 'lead' ? spot : here);
      if (route && step === 'lead') guide.walk(route);
      else if (route) guide.comeOver(route, (tile) => isNearView({ x: (tile.x + 0.5) * TILE_SIZE, y: (tile.y + 0.5) * TILE_SIZE }, this.cameras.main.worldView, TILE_SIZE));
    }
    // (Nobody else can be in the way: they walk past the player, not round them.)
    guide.stepAlong(step === 'lead' ? deltaMs * (Player.SPEED / NpcSprite.SPEED) * LEADER_PACE : deltaMs, () => false);
  }

  /** What follows a Chapter 3 scene: the fights after the hideout scene, the gang running off, the end of the chapter. */
  private afterChapter3Scene(scene: StagedScene): void {
    const door = buildingById(scene.buildingId).door;
    if (scene.beatId === CHAPTER_3_BEATS.wolfJob) this.askWolfJob();
    else if (scene.beatId === CHAPTER_3_BEATS.hideout || scene.beatId === HIDEOUT_AGAIN_SCENE) this.startGangFight();
    else if (scene.beatId === CHAPTER_3_BEATS.gangFlees) this.sendStoryCastOff(door);
    else if (scene.beatId === CHAPTER_3_BEATS.doubleCross) this.sendRivalOff(door);
    else if (scene.beatId === CHAPTER_3_BEATS.client) this.announceChapter4();
  }

  private announceChapter4(): void {
    this.ui.showNotice('That ends Chapter 3. Chapter 4: you are on your own now. Win a council seat in Tin Street, Crestview or Millwick and own 3 businesses or buildings, and every roadblock in the county comes down.', 10000);
  }

  /** One of the Weir Wolves has said their piece: is the player in? */
  private askWolfJob(): void {
    const question = wolfJobQuestion(this.world, this.story);
    if (!question) return this.onWolfAnswer(false);
    this.wolfSays([question.line], question.choices);
  }

  private wolfSays(lines: string[], choices: ChoiceOption[]): void {
    this.player.move(null);
    this.ui.setPrompt(null);
    const npc = this.storyCastSprites.find((g) => g.definition.id === DIMMY.id) ?? null;
    this.conversation = { kind: choices.length > 0 ? 'story-choice' : 'talk', npc, speaker: npc?.definition.name ?? 'Somebody in a bush', subtitle: npc?.definition.occupation ?? '', dialogue: new Conversation(lines, choices), heals: false, ...(choices.length > 0 ? {} : { then: 'wolf-leaves' as const }) };
    this.showCurrentLine();
  }

  private onWolfAnswer(yes: boolean): void {
    const { world, story, lines } = answerWolfJob(this.world, this.story, yes, (id) => whereToFind(this.world, id));
    this.world = world;
    this.story = story;
    this.refreshStatus();
    this.saveNow();
    if (lines.length === 0) return this.sendStoryCastOff(this.playerTile());
    this.wolfSays(lines, []);
  }

  /** The next of the gang steps up: a battle once their lines are read, or, if no creature of the player's can fight, a word to come back. */
  private startGangFight(): void {
    const fighter = nextGangFighter(this.story);
    const sprite = fighter && this.storyCastSprites.find((g) => g.definition.id === fighter.id);
    if (!fighter || !sprite) return;
    sprite.face(directionToward(sprite.feetCenter, this.player.feetCenter));
    const ready = this.playerState.party.some((c) => !isKnockedOut(c));
    this.conversation = {
      kind: 'talk',
      npc: sprite,
      speaker: fighter.name,
      subtitle: fighter.occupation,
      dialogue: new Conversation(ready ? fighter.challenge : [fighter.notReady]),
      heals: false,
      ...(ready ? { then: 'trainer-battle' as const, trainerId: fighter.id } : {}),
    };
    this.player.move(null);
    this.ui.setPrompt(null);
    this.showCurrentLine();
  }

  /**
   * After a fight with one of the gang: beaten, they stay beaten, and the
   * next steps up (once the leader is beaten, the story's next scene
   * follows). Lost, and nothing is taken: the player can come back.
   */
  private endGangFight(fighter: RoadTrainer, won: boolean): void {
    const sprite = this.storyCastSprites.find((g) => g.definition.id === fighter.id) ?? null;
    if (!won) {
      const hurt = partyNeedsHealing(this.playerState);
      this.lostToWolves = hurt ? 'hurt' : 'unhurt';
      // (This notice says how to heal: the usual one for a knocked-out party would cover it.)
      this.partyWasDown = true;
      const what = hurt ? 'Take your time. Press C, then V, to heal: once all your creatures are well, the fight is back on.' : 'Walk away, and come back when you want another go.';
      this.ui.showNotice(`${GANG_NAME[0].toUpperCase()}${GANG_NAME.slice(1)} laugh you off down the street. ${what} The ones you've beaten stay beaten.`, 12000);
      return;
    }
    this.story = beatGangMember(this.story, fighter.id);
    const next = nextGangFighter(this.story);
    this.conversation = {
      kind: 'talk',
      npc: sprite,
      speaker: fighter.name,
      subtitle: fighter.occupation,
      dialogue: new Conversation(fighter.beaten),
      heals: false,
      ...(next ? { then: 'gang-fight' as const } : {}),
    };
    // (After the leader, the gang's last scene starts by itself: the player is at the hideout.)
    if (!next) this.storyCheckedAt = -Infinity;
    this.showCurrentLine();
  }

  /** The story-only characters on screen walk off up the street and are gone. */
  private sendStoryCastOff(door: { x: number; y: number }): void {
    for (const sprite of this.storyCastSprites) {
      const route = findPath(this.grid, sprite.tile, this.walkFrom(door, RIVAL_LEAVES_TILES));
      if (route && route.length > 0) sprite.walk(route);
    }
    this.storyCastLeaving = true;
  }

  private walkStoryCastOff(deltaMs: number): void {
    if (!this.storyCastLeaving) return;
    for (const sprite of this.storyCastSprites) if (sprite.isWalking) sprite.stepAlong(deltaMs, () => false);
    if (this.storyCastSprites.some((sprite) => sprite.isWalking)) return;
    for (const sprite of this.storyCastSprites) sprite.destroy();
    this.storyCastSprites = [];
    this.storyCastLeaving = false;
  }

  private setUpInput(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) throw new Error('Keyboard input is not available');

    keyboard.on('keydown', (event: KeyboardEvent) => {
      if (this.inBattle) return;
      // While naming a gang, every key goes into the name.
      if (this.naming) {
        this.onNamingKey(event);
        return;
      }
      // While a story scene plays, the player can only watch (2026-12-25: they could talk to Marta, and buy her out,
      // while she was being threatened). A walking key held down still counts once it's over.
      if (this.storyStaging.isPlaying && !this.conversation && !this.ui.openPopup && !this.ui.isNewsOpen) {
        if (INTERACT_KEYS.has(event.code) || this.directionInput.press(event.code)) event.preventDefault();
        return;
      }
      // While a popup is open, only its own key (or Escape) does anything: it closes it.
      const popup = this.ui.openPopup;
      if (popup) {
        // The businesses and creatures panels scroll when they're longer than the screen.
        if (popup !== 'map' && SCROLL_KEYS[event.code] !== undefined) {
          this.ui.scrollSheet(SCROLL_KEYS[event.code]);
          return;
        }
        if (MENU_KEYS.has(event.code) || (popup === 'map' ? MAP_KEYS : popup === 'creatures' ? CREATURE_KEYS : popup === 'stats' ? STATS_KEYS : popup === 'gangs' ? GANG_KEYS : popup === 'badges' ? BADGE_KEYS : popup === 'relationships' ? RELATIONSHIP_KEYS : PORTFOLIO_KEYS).has(event.code)) this.ui.hidePopup();
        else if (popup === 'gangs' && ORDER_KEYS.has(event.code) && !event.repeat && (gangOf(this.world, PLAYER_ID) || warConcerns(this.world))) {
          this.ui.hidePopup();
          this.onOrdersChoice({ kind: 'menu' });
        }
        else if (popup === 'creatures' && !event.repeat) this.onCreatureKey(event.code);
        else if (popup === 'map' && event.code === 'KeyG' && !event.repeat) {
          this.mapGangs = !this.mapGangs;
          this.showWorldMap();
        }
        else if (popup === 'map' && event.code === 'KeyF' && !event.repeat && !this.mapGangs) this.cycleMapFamily();
        else if (popup === 'portfolio' && SELL_KEYS.has(event.code) && !event.repeat) {
          this.ui.hidePopup();
          this.openSellMenu();
        } else if (popup === 'portfolio' && RUN_KEYS.has(event.code) && !event.repeat) {
          this.ui.hidePopup();
          this.openRunMenu();
        } else if (popup === 'portfolio' && LANDLORD_KEYS.has(event.code) && !event.repeat) {
          this.ui.hidePopup();
          this.openMyBuildings(0);
        } else if (popup === 'portfolio' && IMAGE_KEYS.has(event.code) && !event.repeat) {
          this.ui.hidePopup();
          this.openMediaMenu();
        } else if (popup === 'portfolio' && PROPERTY_KEYS.has(event.code) && !event.repeat) {
          this.ui.hidePopup();
          this.openBuildingList(this.townHere() ?? this.world.people[PLAYER_ID].townId, 0);
        }
        return;
      }
      if ((MAP_KEYS.has(event.code) || PORTFOLIO_KEYS.has(event.code) || CREATURE_KEYS.has(event.code) || STATS_KEYS.has(event.code) || GANG_KEYS.has(event.code) || BADGE_KEYS.has(event.code) || RELATIONSHIP_KEYS.has(event.code)) && !this.conversation && !this.ui.isNewsOpen && !this.panicking) {
        if (event.repeat) return;
        this.player.move(null);
        this.ui.setPrompt(null);
        if (MAP_KEYS.has(event.code)) {
          this.mapFamily = null;
          this.mapGangs = false;
          this.showWorldMap();
        }
        else if (CREATURE_KEYS.has(event.code)) {
          this.creatureView = 'main';
          this.showCreatures();
        }
        else if (STATS_KEYS.has(event.code)) this.showStats();
        else if (GANG_KEYS.has(event.code)) this.showGangs();
        else if (BADGE_KEYS.has(event.code)) this.showBadges();
        else if (RELATIONSHIP_KEYS.has(event.code)) this.showRelationships();
        else this.showPortfolio();
        return;
      }
      // While the news is open, only the keys that close it do anything.
      if (this.ui.isNewsOpen) {
        if (NEWS_KEYS.has(event.code) && !event.repeat) this.toggleNews();
        else if (MENU_KEYS.has(event.code)) this.ui.hideNews();
        return;
      }
      if (NEWS_KEYS.has(event.code)) {
        if (!this.conversation && !event.repeat) this.toggleNews();
        return;
      }
      if (import.meta.env.DEV && SKIP_DAY_KEYS.has(event.code)) {
        if (!event.repeat) this.passTime(DAY_LENGTH_MS - this.world.msIntoDay);
        return;
      }
      if (INTERACT_KEYS.has(event.code)) {
        event.preventDefault();
        if (!event.repeat) this.onInteract();
        return;
      }
      if (SHOUT_KEYS.has(event.code)) {
        if (!event.repeat) this.shoutAtHitman();
        return;
      }
      if (ITEMS_KEYS.has(event.code)) {
        if (!this.conversation && !event.repeat) this.openItemsPanel();
        return;
      }
      if (COUNCIL_KEYS.has(event.code)) {
        if (!this.conversation && !event.repeat) this.openCampaignMenu();
        return;
      }
      if (POWER_KEYS.has(event.code)) {
        if (!this.conversation && !event.repeat) this.openPowerMenu();
        return;
      }
      if (MENU_KEYS.has(event.code)) {
        if (!this.conversation && !event.repeat) this.openGameMenu();
        return;
      }
      // Up and down move the highlight while a choice is open.
      if (this.conversation?.dialogue.isChoosing) {
        const direction = KEY_DIRECTIONS[event.code];
        if (direction === 'up' || direction === 'down') {
          event.preventDefault();
          this.conversation.dialogue.moveSelection(direction === 'up' ? -1 : 1);
          this.showCurrentLine();
          return;
        }
      }
      // preventDefault stops arrow keys from scrolling the page.
      if (this.directionInput.press(event.code)) event.preventDefault();
    });
    keyboard.on('keyup', (event: KeyboardEvent) => this.directionInput.release(event.code));

    // Key-up events are missed while the window is unfocused, so release
    // everything when focus is lost to avoid the player walking on forever.
    const clear = () => this.directionInput.clear();
    this.game.events.on(Phaser.Core.Events.BLUR, clear);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, clear);
    });
  }
}
