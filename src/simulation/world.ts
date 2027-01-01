import {
  appeal,
  createFoodMarket,
  repairProgress,
  underRepair,
  repairBill,
  usualRent,
  settleWithOwner,
  type FoodMarketState,
  type MarketActionKind,
  type BusinessKind,
} from './foodMarketSimulation';
import {
  BUILD_RULES,
  buildersWanted,
  buildingWorth,
  createBuilder,
  crewPace,
  leastBusy,
  loadsFor,
  templateFor,
  wantsAnotherBuilder,
  type BuildingSite,
  type RepairJob,
  repairDone,
  repairLoads,
  airRightsPrice,
  buildingDemand,
  sitesAtOnce,
  loadPriceOn,
  floorLoads,
  HIGH_RISE_RULES,
  storefrontRent,
} from './constructionSimulation';
import { isLuxuryLine } from '../world/industry';
import {
  collect,
  bearable,
  chooseCollectors,
  creditCollectors,
  cutOf,
  demandFor,
  nextCut,
  isCollectionDue,
  slackers,
  newOwner,
  payFromOwner,
  turnAway,
  watchMarket,
  type GangResponse,
  type GangState,
  type OwnerResponse,
  type Punishment,
} from './gangSimulation';
import {
  bribeOffer,
  loseTrust,
  newOwnerOnBeat,
  offerProtection,
  regainTrust,
  scoreBribe,
  scoreOwnerChoice,
  scoreTurnedAway,
  updateBeat,
  type OfficerState,
} from './policeSimulation';
import { isPlayer, knownAs, OLD_AGE_RULES, oldestNpc, personOf, PLAYER_ID, townOfBuilding, type PersonState, type Role } from './people';
import { guaranteeNecessityWorkers, NECESSITY_JOBS } from './necessityStaffing';
import { clampMood, electLeader, LEADER_RULES, moodChange, replaceLostLeaders } from './gangLeaders';
import { promoteOfficers, staffPolice } from './policeStaffing';
import { liveReasons, reasonsAfter, type Reasons } from './reasons';
import { acceptanceBoost, applyFairWages, applyInteractions, goodwillOf, priceForTownsfolk, pruneGone, salePrice, type Relationships } from './relationships';
import {
  offerPrice,
  readyToOffer,
  recordOffer,
  scoreSellOffer,
  type BadNews,
  type PoliticianState,
  type SellResponse,
} from './politicsSimulation';
import { buildingById, buildingsIn, buildingsInWorld, TOWNS, plotBuildingId, plotsIn, readPlotBuildingId, readWoodBuildingId, woodBuildingId, woodlandIn, type PlotBuildingUse, floorsOf, floorsSiteId, floorUnits, readFloorsSiteId, type WorldBuilding } from '../world/worldMap';
import {
  CAREER_RULES,
  claimShop,
  dailyTakings,
  formGang,
  isStruggling,
  joinGang,
  crewProspect,
  isFront,
  leansToGang,
  scoreGoingStraight,
  shareForRecruit,
  leansToCrime,
  newGangName,
  racketsFor,
  richestUnclaimedShop,
  scoreCareerChoice,
  scoreTemptation,
  shareTakings,
  willTakeOn,
} from './careerSimulation';
import { payAsSavings, routeToShops, spendToday, wantsAt } from './spending';
import { runShippingHub, startingHubs, type ShippingHub } from './shippingSimulation';
import { blackMarketItem, runBlackMarket } from './blackMarket';
import { sellJokeGoods, worksIn, type GoodsSold } from './jokeGoods';
import { payAimedAt, underOrders } from './gangBoss';
import { runContracts, type AssassinsState } from './assassins';
import { runAvengers } from './avengers';
import { assassinsMoveOn } from './hitmenCareers';
import { runWars, type GangWar, type WarSide } from './gangWars';
import { buildingFallsOn } from './directedActions';
import { coupSucceeds, holdGangVote, nextGangVote, plotterTonight, politicsRoll, throwOut, type GangScene } from './gangElections';
import { BUILDING_INDUSTRY, FOOD_INDUSTRY, GANG_RULES, LUXURY_INDUSTRY, SHOP_RENT_RULES, SPENDING_RULES, STOREFRONT_INDUSTRIES, type IndustryRule } from '../config/economy';

/** Days of rent and wages a food-chain business keeps in its till; the owner takes the rest each day. */
const FOOD_CHAIN_RESERVE_DAYS = 3;


/** A food shop's weight in an empty storefront's draw against the new chains (their weights are their shares of wants): food is everyone's need, so it counts as well over its 40% of wants. */
const FOOD_STOREFRONT_WEIGHT = 100;
import { chainOf, coffeeBoost, linkFor, livingWage, nextPrice, nextWage, shareUpChain, smoothedHandled, startingWage, tillLink, tillPrice, wagePaid, workersNeeded, type TillSale } from './chainEngine';
import { addFoodFlow, emptyFoodFlows, type FoodFlows, type FoodLink } from './foodStats';
import { BUSINESS_RULES, canOpenShop, hasFailed, keennessToOpen, middlemanPrice, newShopPrices, openingBasePrice, openingCost, openShop } from './businessSimulation';
import { BANKRUPTCY_RULES, hasLosingWeek } from './bankruptcy';
import { addNotoriety, arrestChance, fadeNotoriety, isHireable, isJailed, isReleased, JUSTICE_RULES, sentence } from './justiceSimulation';
import { averageShare } from './healthChecks';
import { cheaperTown, homeWithRoom, MIGRATION_RULES, shiftRents, nearestTowns, newcomersToday, rememberDeparture, townOfNewcomer, townToMoveTo, type DepartedPerson } from './migrationSimulation';
import { countyOf } from '../world/worldMap';
import { bestBuy, bestFirstBusiness, bidFor, businessReturnPercent, businessWorth, INVEST_RULES, lookChance, marketRisk, requiredReturnPercent } from './investmentSimulation';
import { inventPerson } from './population';
import { councilClinics } from './clinicSimulation';
import { highestBid, looksChance, mustSell, settleBids, spareCash } from './buildingBids';
import { withVampires } from './vampires';
import { allowanceEach, wealthTaxDue, COUNCIL_RULES,  councilJobs, createCouncil, policiesOf, runCouncil, salesTaxOn, transferTaxOn, luxuryTaxOn, betTaxOn, utilityFeeOn, WEALTH_RULES, type CouncilState } from './councilSimulation';
import {
  acceptsOffer, sellsAbove,
  buyChance,
  canBuyCommercial,
  canBuyHome,
  canInvest,
  commercialBuyChance,
  commercialValue,
  councilPrice,
  dailyPayment,
  HOME_RULES,
  homeToBuy,
  homeValue,
  housingFor,
  offerFor,
  payMortgage,
  rentLevels,
  roofRent,
  type PropertyState,
} from './propertySimulation';
import { BANK_RULES, createVault, dueToday, financingFor, heldByBank, canLend, loanId, loanTerms, LOAN_RULES, owedAfter, savingsOf, splitPayment, splitPayoff, type BankVault, type BusinessLoan } from './bankSimulation';
import { businessValue } from './politicsSimulation';
import { electionsOn } from './elections';
import { electionSeed, runCouncilElection } from './councilElections';
import { BUSINESS_NAMES, PRESIDENT_TAX_RULES, presidentsTaxes, shareOut, spendWelfare, taxesDue, taxesInForce } from './presidentTaxes';
import { adBudget, adCompanyFor, ELECTION_AD_RULES, paidForAds, type ElectionAds } from './electionAds';
import {
  presidentialBids,
  presidentialInput,
  presidentialNominees,
  presidentOf,
  runPresidentialElection,
  type PresidentialCampaign,
  type PresidentialResult,
  type PresidentState,
} from './presidentialElection';
import { campaignInputFor, playerSeats, type PlayerCampaign } from './playerElection';
import { passOnCreatures } from './creatureOwnership';
import { createVet, healedAll, isHurt, needsVet, rested, VET_RULES, VET_STAFF, vetHands } from './vetSimulation';
import { boughtOutright, createCreatureStore, CREATURE_STORE_RULES, CREATURE_STORE_STAFF, displayRoom, penRoom, splitSale, storeFor, storeHands, storeOffer, withConsigned, withoutCreature, withPenned, type CreatureStock, type ForSale } from './creatureStoreSimulation';
import { catcherEarnings, caughtCreature, catchesSomething, CATCHER_RULES, foodForTrip } from './catcherSimulation';
import { creaturesWanted, CREATURE_OWNER_RULES, scuffled } from './petSimulation';
import { useEconomy, type EconomyId } from '../config/realAmerica';
import { pitHelpFor, shopForCreatures } from './ownerShopping';
import { ARENA_RULES, arenaTierFor, attendChance, boutTeam, createPit, fighterOf, findFighter, isFightNight, ladderAfterBout, ladderReach, LADDER_RULES, nextStreak, pairBouts, pitSeats, PIT_RULES, PIT_STAFF, pitHands, settlePool, stakeFor, teamBackingChance, type ArenaTier, type Bet, type CardFighter, type Entrant, type PitCard, staysAfterLosing } from './pitSimulation';
import { createTrainer, learned, learningDay, openTrainers, reviewedTrainingFee, TRAINER_STAFF, trained, trainerHands, TRAINING_RULES, trainingAfforded } from './trainingSimulation';
import { affordableBoard, arranged, cheapestKennel, createKennel, KENNEL_RULES, KENNEL_STAFF, kennelHands, kennelOpen, openKennels, reviewedFee } from './kennelSimulation';
import { gangBeast, guardFor, GUARD_RULES, guardReady, hiredMuscle } from './guardSimulation';
import { gainExperience } from '../creatures/experience';
import { fight, strength, teamFight, teamStrength } from '../creatures/fight';
import { ITEMS, type HelpId } from '../creatures/items';
import { campaignsToday, cleaned, createMedia, groupCleaned, groupPriceFor, MEDIA_RULES, MEDIA_STAFF, mediaPrice, nextMediaPrice, wantsCleaning } from './mediaSimulation';
import { buyLuxuryChance, LUXURY_RULES, luxuryAppeal, luxuryPrice } from './luxurySimulation';
import { advertisingRandom, buyCampaigns, campaignBoost, type AdCampaign } from './advertisingSimulation';
import { createFactory, createMine, GOODS, industryOf, lineFor } from './industrySimulation';
import { keepStories, type TownStory } from './townStories';
import { witnessTo } from './witness';
import { keepStolenGuards, takenHome, type StolenGuard } from './stolenGuards';
import { isShut, runDisputes } from './disputes';
import { TIN_STREET_STORY } from './storySeeds';
import { generateWorld, type StorySeed } from './worldGenerator';
import { guaranteeBusinesses } from './guaranteedBusinesses';
import { pickByScore, pickWeighted, SeededRandom } from './random';
import {
  averageProfit,
  hiringLine,
  hire,
  letGo,
  mustLetSomeoneGo,
  easeOffer,
  mostToBid,
  raiseOffer,
  wageToOffer,
  rememberProfit,
  reviewStaffForNewOwner,
  wageBill,
  paidOf,
  staffRoom,
  wantsToHire,
  helpTooMany,
  wantsHelp,
  WORK_RULES,
  type Worker,
  type Workload,
} from './workSimulation';
import { businessWord, createFarm, cropFor } from './farmSimulation';
import { beingCleared, fellingPace, freestTreeCompany, isTreeCompany, landNeeded, TREE_RULES, type Clearing, type LandUse } from './treeCompanies';
import { WOODLAND_RULES } from '../world/woodland';

/** A farm's crop, if it grows something other than food. */
const withCrop = (crop: Crop | undefined) => (crop ? { crop } : {});
import { createDistributor } from './distributorSimulation';
import { createDepot } from './depotSimulation';
import type { Creature } from '../creatures/creature';
import { getSpecies, isLegendary } from '../creatures/creatures';
import { businessKindFor, canOpenHere, customersFor, isChainKind, isLastLink, missingTills, STOREFRONT_CHAIN_KINDS, storefrontIndustryOf, supplyReady, tooManyShops, tradesToChangeTo, type ChainKind } from './openingRules';
import type { Crop } from './foodMarketSimulation';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { stirUprising, type UprisingState } from './uprising';

/** How long one world day lasts in real time while the game is open. */
export const DAY_LENGTH_MS = 2 * 60 * 1000;

/** Only the most recent events are kept, so saves don't grow forever. */
export const MAX_EVENTS = 200;

/**
 * Everything the world simulation owns. Plain JSON-friendly data with no
 * Phaser code, so it can be saved and later run on a server.
 *
 * This is the coordinator: it keeps the clock, the random seed, the people
 * and the event history, and runs each simulation system (the food
 * markets, then the gangs and police, then the politicians) once per
 * world day.
 */
export interface WorldState {
  /** The councillor's bargains, by business id (2026-12-08). */
  bargains?: Record<string, Bargain>;
  /** The County President (presidentialElection.ts). Missing until the first presidential election. */
  president?: PresidentState;
  /** Towns emptied by a disaster (toxicCloud.ts): from which day newcomers move in, one a day, and how many people until it stops. */
  resettling?: Record<string, { from: number; people: number }>;
  /** The gang wars declared or being fought, by id (see gangWars.ts). Missing: none. */
  wars?: Record<string, GangWar>;
  /** Who has been paid to kill whom, and who's safe from it for now (see assassins.ts). Missing: nobody. */
  assassins?: AssassinsState;
  /** The people are up in arms about how much the player owns (see uprising.ts). Missing: they aren't. */
  uprising?: UprisingState;
  /** Guards of the player's that gangs have walked off with (see stolenGuards.ts). Missing: none. */
  stolenGuards?: StolenGuard[];
  /** What each town remembers of the last few days (see townStories.ts). Missing: nothing yet. */
  stories?: TownStory[];
  /** Special tax money not yet spent on the people (presidentTaxes.ts). */
  countyFund?: number;
  /** The player's plan for the next presidential election. */
  presidentialCampaign?: PresidentialCampaign;
  /** The player's plan for the next council vote in their town: whether they stand, and any bribe (playerElection.ts). */
  playerCampaign?: PlayerCampaign;
  /** The current world day, starting at 1. */
  day: number;
  /**
   * The towns this world is made of, by id (sorted): every town on the map
   * in a normal game, or just some of them (the tutorial world is Tin Street
   * and Crestview). Only these towns have people, shops and newcomers.
   */
  towns: string[];
  /** How far into the current day the clock is, in real milliseconds. */
  msIntoDay: number;
  /** Seed for the simulation's random choices; changes as they are made. */
  rngSeed: number;
  /** Everyone the simulation tracks, by person id (the same id as their NPC, if they're on the map). */
  people: Record<string, PersonState>;
  /** Food markets by id. */
  markets: Record<string, FoodMarketState>;
  /** Gangs by id. */
  gangs: Record<string, GangState>;
  /** Police officers' work, by person id. */
  officers: Record<string, OfficerState>;
  /** How people feel about each other (see relationships.ts). Missing: no relationships yet. */
  relationships?: Relationships;
  /** What those feelings came from (see reasons.ts). Missing: nothing remembered yet. */
  reasons?: Reasons;
  /** Politicians' dealings, by person id. */
  politicians: Record<string, PoliticianState>;
  /** Each town's council: its treasury and public workers, by town id (see councilSimulation.ts). */
  councils: Record<string, CouncilState>;
  /** Buildings someone has bought, by building id; everything else belongs to its town's council (see propertySimulation.ts). */
  property: Record<string, PropertyState>;
  /** Each bank's vault and its depositors' accounts, by the bank's business id (see bankSimulation.ts). */
  banks: Record<string, BankVault>;
  /**
   * Each town's money waiting to be spent at its shops, by town id: what
   * its people paid for food, which becomes the next day's customers.
   */
  spending: Record<string, number>;
  /**
   * Each county's upkeep pot, by county id (2026-12-10): the upkeep share of the rents paid in it, which its builder firms
   * lay as upkeep work the next day (see HOME_RULES.upkeepSharePercent). Missing means empty.
   */
  upkeep?: Record<string, number>;
  /**
   * Debts worked off or written off as bankruptcy so far (2026-12-08): owners in debt work it off unpaid at the minimum
   * wage a day, and a debt that dies with its owner is written off. Coins don't move for these, so the money total
   * subtracts this (see totalMoney). Missing in older saves: nothing forgiven yet.
   */
  debtsForgiven?: number;
  /** Money printed by councils for their food chains, quantitative easing (2026-12-08). Subtracted in totalMoney. Missing: none. */
  moneyPrinted?: number;
  /** Each town's shop rents, in percent of the usual (see SHOP_RENT_RULES). Missing: the usual. */
  shopRents?: Record<string, number>;
  /**
   * Each industry's price, by industry id, where it has drifted to (2026-12-10, see chainEngine.ts): the till charges it
   * rounded to a whole coin. Missing: the industry's starting price.
   */
  prices?: Record<string, number>;
  /** The economy this world was made with (config/realAmerica.ts). Missing: the ordinary one. */
  economy?: EconomyId;
  /** People who have left town, by their old id, remembered so old news can still name them. */
  departed: Record<string, DepartedPerson>;
  /**
   * Buildings put up on towns' empty plots, by building id (see
   * plotBuildingId in worldMap.ts). Missing in worlds from before
   * construction: nothing built yet.
   */
  built?: Record<string, BuiltBuilding>;
  /** Buildings going up on plots, by the id they'll have (see constructionSimulation.ts). Missing in worlds from before: none. */
  sites?: Record<string, BuildingSite>;
  /** Loans for buying businesses or shares, by loanId (see bankSimulation.ts). Missing if none. */
  loans?: Record<string, BusinessLoan>;
  /** Advertising campaigns running, by the advertising shop's id (see advertisingSimulation.ts). Missing if none. */
  campaigns?: Record<string, AdCampaign>;
  /** Repairs builder firms are doing, by the wrecked business's id (see RepairJob). Missing if none. */
  repairs?: Record<string, RepairJob>;
  /**
   * The day a business of a kind last failed in a town, by "<town>|<kind>" (2026-12-10): nobody opens that kind there
   * again for BUSINESS_RULES.reopenAfterFailureDays, so a town doesn't open the same losing business over and over.
   * Only recent failures are kept. Missing if none.
   */
  failedLately?: Record<string, number>;
  /** Crimes an officer near the player is there to see today: who, by business (see witness.ts). Gone by tomorrow. */
  seenToday?: Record<string, string>;
  /** Ports and railroads, by id: privately owned hubs that take the export fees (see shippingSimulation.ts). Missing if none. */
  shipping?: Record<string, ShippingHub>;
  /** Offers people have made for the player's businesses, by offerId (see SaleOffer). Missing if none. */
  offers?: Record<string, SaleOffer>;
  /** Offers people have made for the player's buildings, by offerId (buyer@building; see BuildingOffer). Missing if none. */
  buildingOffers?: Record<string, BuildingOffer>;
  /** What has happened, oldest first. */
  events: WorldEvent[];
}

/**
 * Someone's offer to buy a business the player owns (the user's design,
 * 2026-12-03): good for `OFFER_RULES.goodForDays` days from the morning
 * after it's made, then gone. The player may take it or let it lapse.
 */
export interface SaleOffer {
  buyerId: string;
  marketId: string;
  price: number;
  /** The day it was made (at that day's end). */
  day: number;
  /** The last day the player can take it. */
  untilDay: number;
}

/**
 * Someone's offer to buy a building the player owns (the user's choice,
 * 2026-12-03: like a business's, good for 2 days, never taken without the
 * player). Made where an owner who wasn't the player would have sold: an
 * offer of at least 10% over what it's worth.
 */
export interface BuildingOffer {
  buyerId: string;
  buildingId: string;
  price: number;
  day: number;
  untilDay: number;
}

export const OFFER_RULES = {
  /** How many days an offer for the player's business stays good. */
  goodForDays: 2,
} as const;

/** An offer's id: one buyer's offer for one business. */
export function offerId(buyerId: string, marketId: string): string {
  return `${buyerId}@${marketId}`;
}

/** A building put up on an empty plot. */
export interface BuiltBuilding {
  /** The day it was finished. */
  day: number;
}


/**
 * Something that happened in the world. Stored as facts rather than text,
 * so the wording can change without touching saves; `describeWorldEvent`
 * turns it into a sentence.
 */
export interface MarketDayEvent {
  type: 'market-day';
  /** The day the trading happened. */
  day: number;
  marketId: string;
  ownerId: string;
  sold: number;
  turnedAway: number;
  /** Coins taken from sales. */
  takings: number;
  /** Whether the market was closed all day because its building is wrecked. */
  closed: boolean;
  /** What the owner decided afterwards. */
  action: MarketActionKind;
  /** Items bought, the new price, or the repair cost, depending on the action. */
  amount: number;
  /** Coins paid to the market's workers. */
  wages: number;
  /** Coins moved into the owner's bank at the end of the day (negative: taken out to cover debt). */
  banked: number;
  /** The market's cash after the day. Below zero means it is in debt. */
  cash: number;
  /** The owner's bank balance after the day. */
  ownerBank: number;
}

/** A gang came to collect protection money from a market's owner. */
export interface ProtectionEvent {
  type: 'protection';
  day: number;
  gangId: string;
  /** The gang's name, for the news. */
  gangName: string;
  marketId: string;
  ownerId: string;
  demand: number;
  /** What the owner and the gang had seen the market earn since the last visit. */
  recentIncome: number;
  paid: boolean;
  /** What the gang did in response. */
  response: GangResponse;
  punishment: Punishment | null;
  /** Items stolen from the shelves. */
  stolen: number;
  nextDemand: number;
  /** The gang members who came to collect. */
  collectorIds: string[];
}

/** A police officer heard about a gang's racket and offered the owner protection. */
export interface PoliceOfferEvent {
  type: 'police-offer';
  day: number;
  officerId: string;
  officerName: string;
  gangName: string;
  marketId: string;
  ownerId: string;
  fee: number;
}

/** What a gang did after a police officer turned it away. */
export type TurnedAwayReaction = 'backed-off' | 'bribe-refused' | 'bribe-accepted';

/** An owner paid a police officer for protection when the gang came to collect. */
export interface PoliceVisitEvent {
  type: 'police-visit';
  day: number;
  officerId: string;
  officerName: string;
  gangId: string;
  gangName: string;
  marketId: string;
  ownerId: string;
  /** What the owner paid the officer. */
  fee: number;
  /** True if the officer had been bribed and let the gang in anyway. */
  lookedAway: boolean;
  /** When the officer did turn the gang away: what the gang did next. */
  gangReaction: TurnedAwayReaction | null;
  /** Coins the gang paid (or offered) the officer this visit; 0 if none. */
  bribe: number;
  /** The owner's trust in the officer afterwards, from 0 to 1. */
  trust: number;
  /** The gang members who came to collect. */
  collectorIds: string[];
}

/** Someone with savings to spare bought a going business from its owner, at the owner's asking price (see investmentSimulation.ts). */
export interface BusinessBoughtEvent {
  type: 'business-bought';
  day: number;
  marketId: string;
  /** The owner who sold. */
  ownerId: string;
  buyerId: string;
  price: number;
  /** Whether the seller lived above it, and so lost their home. */
  lostHome: boolean;
}

/** A developer agreed with a builder (or, with none in the county yet, will) to put up a building on a plot. */
export interface BuildingStartedEvent {
  type: 'building-started';
  day: number;
  /** The builder firm, or null while the county has none. */
  marketId: string | null;
  /** The developer. */
  ownerId: string;
  townId: string;
  /** The building it will be (see plotBuildingId). */
  buildingId: string;
  /** What the whole building will cost them. */
  price: number;
  /** Who owns the builder firm, if there is one. */
  builderOwnerId?: string;
  /** Whose building the floors go on top of, and what they were paid for the air rights (included in the price), if it's someone else's. */
  landSellerId?: string;
  landPrice?: number;
  /** On a woodland lot: who owns the tree company clearing it first. */
  clearedById?: string;
}

/** A woodland lot's last tree came down (see treeCompanies.ts): the builders can start. */
export interface LandClearedEvent {
  type: 'land-cleared';
  day: number;
  /** The tree company that did it. */
  marketId: string;
  /** Who paid, and owns the land. */
  ownerId: string;
  companyOwnerId: string;
  townId: string;
  buildingId: string;
  price: number;
}

/** A building on a plot was finished: its developer owns it. */
export interface BuildingFinishedEvent {
  type: 'building-finished';
  day: number;
  /** The builder firm that finished it. */
  marketId: string;
  /** The developer, who owns it now. */
  ownerId: string;
  townId: string;
  buildingId: string;
}

/** A building site was given up: its developer is gone. The plot is empty again. */
export interface BuildingAbandonedEvent {
  type: 'building-abandoned';
  day: number;
  marketId: null;
  /** The developer who was paying for it. */
  ownerId: string;
  townId: string;
  buildingId: string;
}

/** What a building on a plot is, for news: "cottage", "shop", "tenement". */
function plotBuildingWord(buildingId: string): string {
  return readWoodBuildingId(buildingId)?.use ?? readPlotBuildingId(buildingId)?.template ?? (readFloorsSiteId(buildingId) ? 'floors' : 'building');
}

/** A politician offered to buy a market from its owner after some bad news. */
export interface BuyoutOfferEvent {
  type: 'buyout-offer';
  day: number;
  politicianId: string;
  politicianName: string;
  marketId: string;
  /** The owner he made the offer to. */
  ownerId: string;
  /** What brought him round. */
  reason: BadNews;
  price: number;
  /** True if the owner sold. */
  accepted: boolean;
}

/** What happened to someone's job. `quit` is walking out for a gang; `left` is leaving of one's own accord (the player). */
export type JobChange = 'hired' | 'fired' | 'fired-by-new-owner' | 'pay-cut' | 'quit' | 'left';

/** An election day (see elections.ts): a town votes for its mayor and council, or the county (townId null) for its President. */
export interface ElectionDayEvent {
  type: 'election-day';
  day: number;
  marketId: null;
  ownerId: null;
  townId: string | null;
  /** How many people can vote: those in the town that day (the county: everyone). Jailed people can't. */
  electors: number;
}

/** An owner took someone on, let them go, or cut their pay. */
/** A council election in a town (see councilElections.ts): who was elected, and who lost a seat. */
export interface CouncilElectionEvent {
  type: 'council-election';
  day: number;
  marketId: null;
  ownerId: null;
  townId: string;
  electors: number;
  candidates: string[];
  winners: string[];
  mayor: string | null;
  unseated: string[];
  /** The gang that supervised the vote, if a bribe reached one: whom it backed and what it was paid. */
  supervisor: { gangId: string; candidateId: string; amount: number } | null;
  /** Voters the supervising gang fought and beat, who backed the briber. */
  lostFights: number;
  /** Beaten voters who read about it in the paper and voted as they pleased anyway. Missing if none did. */
  exposed?: number;
  /** The candidates who paid for adverts, and how much (electionAds.ts). Missing if none did. */
  ads?: ElectionAds[];
  /** Gang members who won seats, and so left their gangs. */
  leftGangs: string[];
  /** Police officers who won seats, and so left the force. */
  leftForce: string[];
}

/** A presidential election (see presidentialElection.ts): everyone who stood with their votes, and who paid which gangs. */
export interface PresidentialElectionEvent extends PresidentialResult {
  type: 'presidential-election';
  marketId: null;
  ownerId: null;
}

/** The County President's special taxes (see presidentTaxes.ts): what's taxed, and what it has raised since they took office. */
export interface SpecialTaxesEvent {
  type: 'special-taxes';
  day: number;
  marketId: null;
  ownerId: string;
  taxes: { kind: BusinessKind; percent: number }[];
  raised: number;
  kept: number;
}

/** A toxic cloud emptied some towns (see toxicCloud.ts); `ownerId` is who took what was left. */
export interface ToxicCloudEvent {
  type: 'toxic-cloud';
  day: number;
  marketId: null;
  ownerId: string;
  townIds: string[];
  dead: number;
  survivors: number;
  /** The businesses and buildings the buyer came out of it with. */
  businesses: number;
  buildings: number;
}

/** Somebody was sent to kill somebody (see assassins.ts), and how it went. */
/** Somebody has found whoever killed their friend (avengers.ts). */
export interface AvengerEvent {
  type: 'avenger';
  day: number;
  marketId: null;
  /** Whoever was looking. */
  ownerId: string;
  killerId: string;
  hirerId: string;
  /** Their friend's name. */
  victim: string;
  /** Whether they now know who paid. */
  told: boolean;
}

export interface AssassinationEvent {
  type: 'assassination';
  day: number;
  marketId: null;
  /** Whom they were after. */
  ownerId: string;
  hirerId: string;
  assassinId: string;
  gangId: string;
  gangName: string;
  /** ('greed': the assassin has come back for whoever hired them, so is both.) */
  why: 'paid' | 'war' | 'greed';
  /** Dead; seen off; stopped by an officer; or, for the player, left with next to nothing. */
  outcome: 'killed' | 'beaten' | 'stopped' | 'robbed';
  /** Whether everybody knows who sent them. */
  named: boolean;
  /** What the assassin made on top. */
  cut: number;
  officerId?: string;
  /** The player stepped in. */
  savedById?: string;
  /** Where the dead lived, or worked. */
  townId?: string;
  buildingId?: string;
}

/** The people against the player, who owns too much (see uprising.ts): how it's going, and how many businesses were signed away. */
export interface UprisingEvent {
  type: 'uprising';
  day: number;
  marketId: null;
  ownerId: string;
  act: 'grumbling' | 'calmed' | 'beaten' | 'signed' | 'lost';
  businesses: number;
}

/** An officer saw the player commit a crime, and stepped in (see playerPolice.ts): how it ended, and the fine or the bribe paid. */
export interface PlayerCaughtEvent {
  type: 'player-caught';
  day: number;
  marketId: null;
  ownerId: string;
  officerId: string;
  act: 'fined' | 'bribed' | 'beaten';
  amount: number;
}

export interface JobEvent {
  type: 'job';
  day: number;
  marketId: string;
  /** The employer. */
  ownerId: string;
  workerId: string;
  change: JobChange;
  /** The daily wage: what they were hired at, were earning when let go, or were cut to. */
  wage: number;
  /** For a farm's truck driver. */
  duty?: 'driver';
}

/**
 * A gang came to collect from a business with a guard (see guardSimulation.ts):
 * the guard fought the gang's beast, or the gang, with no beast fit to fight,
 * was turned away.
 */
export interface GuardFightEvent {
  type: 'guard-fight';
  day: number;
  marketId: string;
  ownerId: string;
  gangId: string;
  gangName: string;
  /** The guard as the fight began. */
  guard: Creature;
  /** The gang member whose beast fought, and the beast as the fight began (missing if the gang had none). */
  memberId?: string;
  beast?: Creature;
  /** Who won: the guard (the gang pays the owner), the gang (it steals the guard, and the owner pays), or nobody fought. */
  winner: 'guard' | 'gang' | 'no-beast';
  /** What the loser paid the winner (the loser always pays): the gang's demand, as far as the loser's money went. */
  paid?: number;
  /** The player fought them off in person, at one of their own businesses; `guard` is the creature they led with. */
  inPerson?: true;
  /** It was a night of a gang war (gangWars.ts): the gang came to wreck the place, not to collect. */
  atWar?: true;
  /** The gang had a grudge, and hired the beast for the job. */
  hired?: true;
}

/** What became of a guard of the player's that a gang took (see stolenGuards.ts). */
export interface StolenGuardEvent {
  type: 'stolen-guard';
  day: number;
  /** The business it was guarding. */
  marketId: string;
  ownerId: string;
  act: 'passed-on' | 'won-back' | 'came-home';
  speciesId: string;
  level: number;
  /** Who has it now, or had it last. */
  holderId: string;
}

/** One bout on a fight night: the two fighters (as the bout began), who won, and what was bet on it. */
export interface PitBout {
  aId: string;
  a: Creature;
  bId: string;
  b: Creature;
  winner: 'a' | 'b';
  /** Coins bet on the bout, all told. */
  pot: number;
}

/** A fight night at a pit (see pitSimulation.ts): its crowd, its bouts, and what the pit took. */
export interface PitNightEvent {
  type: 'pit-night';
  day: number;
  marketId: string;
  ownerId: string;
  /** How many paid to watch. */
  crowd: number;
  bouts: PitBout[];
  /** What the pit took: admissions and its cut of the betting. */
  takings: number;
  /** How many bets were placed that night, and the biggest (for the world report; not saved). */
  bettors?: number;
  biggestBet?: number;
  /** Who bet that night (for the world report; not saved). */
  bettorIds?: string[];
  /** The player's part, if they bet on the card: what they staked on it, and what came back. */
  player?: { staked: number; won: number };
}

/** A kennel turned out someone's boarded creatures, back to the wild: the board wasn't paid, or there was no kennel in reach (see kennelSimulation.ts). */
export interface KennelEvent {
  type: 'kennel';
  day: number;
  /** The kennel, or null when there was none in reach. */
  marketId: string | null;
  ownerId: string;
  /** The kinds of creature turned out (species ids). */
  turnedOut: string[];
}

/** Someone took up catching wild creatures for a living, or gave it up (see catcherSimulation.ts). */
export interface CatcherEvent {
  type: 'catcher';
  day: number;
  marketId: null;
  /** The catcher. */
  ownerId: string;
  townId: string;
  change: 'started' | 'gave-up';
  /** They walked out of a job for it, because catching pays better. */
  quitJob?: boolean;
}

/** Someone with no money and no work joined a gang. */
export interface JoinedGangEvent {
  type: 'joined-gang';
  day: number;
  marketId: null;
  /** The person who joined. */
  ownerId: string;
  gangId: string;
  gangName: string;
  /** Who talked them into it, if anyone (the player, recruiting). */
  invitedById?: string;
}

/**
 * The player threatened someone: robbed them of the coins they had on
 * them, leaned on their business for cash, or made them hand over a job.
 */
export interface ThreatEvent {
  type: 'threat';
  day: number;
  /** The business leaned on, or null for a robbery in the street. */
  marketId: string | null;
  /** The person threatened. */
  ownerId: string;
  /** Who did it. */
  byId: string;
  act: 'robbed' | 'extorted' | 'demanded-job' | 'demanded-cut' | 'forced-sale' | 'wrecked';
  /** Coins taken; for a job, the daily wage; for a forced sale, the price paid; for a cut, the share in percent. */
  amount: number;
  /** Of the coins taken, what went to the threatener's gang, if they're in one. */
  gangCut?: number;
  /** For a demanded cut or a forced sale, whether the owner gave in (missing for the others, which always work). */
  gaveIn?: boolean;
  /** The kind of creature that fought for the target and saw the threatener off (see playerFights.ts); the threat failed. */
  seenOffBy?: string;
}

/** The player bought a share of a business's profit from its owner. */
export interface ShareBoughtEvent {
  type: 'share-bought';
  day: number;
  marketId: string;
  /** The owner who sold the share. */
  ownerId: string;
  buyerId: string;
  price: number;
  sharePercent: number;
  /** A partner who sold their share on (missing when the owner sold it). */
  sellerId?: string;
}

/** A builder firm laid the last load of a wrecked business's repair: it opens again the next morning. */
export interface RepairedEvent {
  type: 'repaired';
  day: number;
  marketId: string;
  /** The business's owner, who paid for it. */
  ownerId: string;
  builderId: string;
  /** What the whole repair cost them. */
  price: number;
}

/** Someone offered to buy the player's building (see BuildingOffer). */
export interface BuildingOfferEvent {
  type: 'building-offer';
  day: number;
  marketId: null;
  /** The owner offered to: the player. */
  ownerId: string;
  buyerId: string;
  buildingId: string;
  price: number;
  untilDay: number;
}

/** Someone offered to buy the player's business (see SaleOffer). */
export interface SaleOfferEvent {
  type: 'sale-offer';
  day: number;
  marketId: string;
  /** The owner offered to: the player. */
  ownerId: string;
  buyerId: string;
  price: number;
  untilDay: number;
}

/** Something about a loan for a business: taken out, a day's payment (or a missed one), paid off, or the bank taking the business back. */
export interface BusinessLoanEvent {
  type: 'business-loan';
  day: number;
  marketId: string;
  /** The borrower. */
  ownerId: string;
  lenderId: string;
  act: 'taken' | 'paid' | 'missed' | 'repaid' | 'repossessed';
  /** Borrowed (taken), paid (paid, repaid), or still owing (missed, repossessed). */
  amount: number;
  share: boolean;
}

/** A silent partner's share of a business's profit for the day. */
export interface DividendEvent {
  type: 'dividend';
  day: number;
  marketId: string;
  /** The partner paid. */
  ownerId: string;
  amount: number;
}

/** A gang threw out a member who hadn't brought money in (the player, whom gangs never kill). */
export interface KickedOutEvent {
  type: 'kicked-out';
  day: number;
  marketId: null;
  ownerId: string;
  gangId: string;
  gangName: string;
}

/** A struggling food shop's owner turned it into another kind of business (2026-12-23). */
export interface ChangedTradeEvent {
  type: 'changed-trade';
  day: number;
  /** The business as it is now. */
  marketId: string;
  ownerId: string;
  /** Its id as a food shop. */
  formerId: string;
}

/** A gang member whose share was worse than honest pay left to look for work (2026-12-23). */
export interface LeftGangEvent {
  type: 'left-gang';
  day: number;
  marketId: null;
  ownerId: string;
  gangId: string;
  gangName: string;
  /** They've made their money killing people (hitmenCareers.ts). Missing: honest work pays better. */
  retired?: true;
}

/** People who turned to crime together started a gang of their own. */
export interface GangFormedEvent {
  type: 'gang-formed';
  day: number;
  marketId: null;
  /** The gang's leader. */
  ownerId: string;
  gangId: string;
  gangName: string;
  /** Everyone in it, leader first. */
  memberIds: string[];
}

/** A gang set its sights on a shop it will start squeezing. */
export interface ShopClaimedEvent {
  type: 'shop-claimed';
  day: number;
  marketId: string;
  /** The shop's owner. */
  ownerId: string;
  gangId: string;
  gangName: string;
}

/** An officer saw a gang rob or wreck a shop, and stepped in (or didn't). */
export interface InvestigationEvent {
  type: 'investigation';
  day: number;
  marketId: string;
  /** The shop's owner. */
  ownerId: string;
  officerId: string;
  officerName: string;
  gangId: string;
  gangName: string;
  crime: 'robbery' | 'wrecking';
  /** Who was arrested, or null if nobody was. */
  arrestedId: string | null;
  /** True if nobody was arrested because the gang pays the officer to look away. */
  paidToLookAway: boolean;
  /** The fine paid (0 if nobody was arrested, or they had nothing). */
  fine: number;
  /** True if the person arrested went to the cells (only in saves from before nobody went to jail, 2026-12-03). */
  jailed: boolean;
}

/** Someone came out of the cells. */
export interface ReleasedEvent {
  type: 'released';
  day: number;
  marketId: null;
  /** The person released. */
  ownerId: string;
  /** How long they were inside. */
  days: number;
}

/** A shop failed for good and closed. */
export interface ShopClosedEvent {
  type: 'shop-closed';
  day: number;
  marketId: string;
  /** Its last owner. */
  ownerId: string;
  /** The debt it closed owing. */
  debt: number;
  /** The building it was in (which stands empty now; its owner may be the player). */
  buildingId?: string;
  /** Closed by bankruptcy (see bankruptcy.ts), not passed on to its owner to work off. */
  bankrupt?: boolean;
  /** The part of the debt written off by the bankruptcy (what the owner's savings couldn't cover). */
  writtenOff?: number;
}

/** Someone opened a new shop in an empty storefront. */
export interface ShopOpenedEvent {
  type: 'shop-opened';
  day: number;
  marketId: string;
  /** The new owner. */
  ownerId: string;
  /** What they put in to open it. */
  cost: number;
  /** What they did before: say, a gang member going straight. */
  formerRole: Role;
}

/** Someone broke and out of work left town for good. */
export interface MovedAwayEvent {
  type: 'moved-away';
  day: number;
  marketId: null;
  /** The person who left (now only in `departed`). */
  ownerId: string;
  townId: string;
}

/** Someone moved from one town to another. */
export interface MovedEvent {
  type: 'moved';
  day: number;
  marketId: null;
  ownerId: string;
  fromTownId: string;
  townId: string;
  /** Whether they went for a job nobody there could take, just for a fresh start, or for cheaper rent. */
  reason: 'work' | 'fresh-start' | 'rent';
}

/** Someone in the county came of age: a new adult, with nothing to their name. */
export interface CameOfAgeEvent {
  type: 'came-of-age';
  day: number;
  marketId: null;
  ownerId: string;
  townId: string;
}

/** Someone died of old age (every 20 days, the oldest NPC; their estate goes to the council). */
export interface PassedAwayEvent {
  type: 'passed-away';
  day: number;
  marketId: null;
  ownerId: string;
  townId: string;
}

/** A baby was born into a home with room (no money, nothing to their name). */
export interface BornEvent {
  type: 'born';
  day: number;
  marketId: null;
  ownerId: string;
  townId: string;
}

/** Someone new came to town looking for work. (From before the world was closed; only in older saves' news.) */
export interface ArrivedEvent {
  type: 'arrived';
  day: number;
  marketId: null;
  /** The newcomer. */
  ownerId: string;
  townId: string;
  /** Whether they came for a job nobody could take, or just for a fresh start. */
  reason: 'work' | 'fresh-start';
}

/** Someone bought a home (from the council, or a bank that took it back), with a loan from a bank. */
export interface HomeBoughtEvent {
  type: 'home-bought';
  day: number;
  marketId: null;
  /** The buyer. */
  ownerId: string;
  townId: string;
  buildingId: string;
  price: number;
  /** The bank that lent the money (missing in news from before the banks), and what's owed it with interest. */
  lenderId?: string;
  owed?: number;
  /** Who sold it: a person, a bank, or null for the council (missing in news from before the property market); and what it was worth. */
  sellerId?: string | null;
  value?: number;
  /** Bought to let, not to live in. */
  toLet?: boolean;
}

/** Someone bought a business building from the council, on a mortgage; the business in it now pays them its rent. */
export interface PropertyBoughtEvent {
  type: 'property-bought';
  day: number;
  /** The business trading from it. */
  marketId: string;
  /** The buyer. */
  ownerId: string;
  townId: string;
  buildingId: string;
  price: number;
  /** Whether the buyer runs the business in it. */
  ownBusiness: boolean;
  /** The bank that lent the money (missing in news from before the banks), and what's owed it with interest. */
  lenderId?: string;
  owed?: number;
  /** Who sold it: a person, a bank, or null for the council (missing in news from before the property market); and what it was worth. */
  sellerId?: string | null;
  value?: number;
}

/** An owner fell too far behind on their payments, and the lender (a bank, or the council) took the home (or business building) back. */
export interface HomeLostEvent {
  type: 'home-lost';
  day: number;
  marketId: null;
  ownerId: string;
  townId: string;
  buildingId: string;
  /** What they still owed. */
  owed: number;
  /** The bank that took it, or null (or missing, in older news) if it was the council. */
  lenderId?: string | null;
}

/** Somebody bought black-market goods from a gang (see blackMarket.ts). */
export interface BlackMarketSalesEvent {
  type: 'black-market-sales';
  day: number;
  marketId: null;
  /** The gang member who sold them; the takings go in the gang's kitty. */
  ownerId: string;
  gangId: string;
  gangName: string;
  townId: string;
  buyerId: string;
  itemId: string;
  price: number;
  quantity: number;
}

/** A day's trade at a luxury store: who bought one of its fine things, at what price. */
export interface LuxurySalesEvent {
  type: 'luxury-sales';
  day: number;
  marketId: string;
  ownerId: string;
  price: number;
  buyerIds: string[];
  /** What each buyer bought (missing in news from before the factories). */
  items?: string[];
}

/** A creature somebody had on display at a creature store found a buyer (see creatureStoreSimulation.ts). */
export interface CreatureSoldEvent {
  type: 'creature-sold';
  day: number;
  marketId: string;
  /** Whose creature it was. */
  ownerId: string;
  buyerId: string;
  speciesId: string;
  level: number;
  price: number;
  /** What the seller got, once the store had its cut. */
  gets: number;
}

/** A day's trade at a media company: whose names it cleaned up, at what price each. */
export interface MediaSalesEvent {
  type: 'media-sales';
  day: number;
  marketId: string;
  ownerId: string;
  price: number;
  buyerIds: string[];
}

/** A bank's owner went broke, and someone with the money took the bank on, paying its debts. */
export interface BankTakenOverEvent {
  type: 'bank-taken-over';
  day: number;
  marketId: string;
  /** The new owner. */
  ownerId: string;
  formerOwnerId: string;
  /** What the new owner put into the till. */
  cost: number;
}

/** A town council paid its poorer people their daily allowance. */
export interface AllowancePaidEvent {
  type: 'allowance-paid';
  day: number;
  marketId: null;
  /** Nobody in particular: the council paid everyone in `recipientIds`. */
  ownerId: null;
  townId: string;
  /** What each of them got. */
  each: number;
  recipientIds: string[];
}

/** A town council took someone on, or let them go. */
export interface CouncilJobEvent {
  type: 'council-job';
  day: number;
  marketId: null;
  /** The council worker. */
  ownerId: string;
  townId: string;
  change: 'hired' | 'fired';
  wage: number;
}

/** A gang killed one of its own for not providing. */
export interface KilledEvent {
  type: 'killed';
  day: number;
  marketId: null;
  /** The person killed (now only in `departed`). */
  ownerId: string;
  gangId: string;
  gangName: string;
  /** The gang member who took their creatures, if they had any and someone could. */
  heirId?: string;
  /** Killed by their members for having led them into the ground (their leader's mood gone too low). */
  overthrown?: boolean;
  /** Killed when their Town Hall was brought down on them (Chapter 5 of the story). */
  townHall?: boolean;
}

/** The landlord set the rent a business pays (from one level to another). A rise sours the tenant on the landlord. */
export interface RentSetEvent {
  type: 'rent-set';
  day: number;
  marketId: string;
  buildingId: string;
  /** The tenant (the business's owner). */
  ownerId: string;
  /** The landlord who set it. */
  byId: string;
  /** The daily rent before and after. */
  from: number;
  to: number;
}

/** An officer joined the force, left it (the council let them go), or was promoted. */
export interface PoliceChangeEvent {
  type: 'police-change';
  day: number;
  marketId: null;
  ownerId: string;
  townId: string;
  change: 'joined' | 'left' | 'promoted';
  rank: number;
}

/** The council paid its town's officers their salaries today. */
export interface PolicePayEvent {
  type: 'police-pay';
  day: number;
  marketId: null;
  ownerId: null;
  townId: string;
  payments: { personId: string; amount: number }[];
}

/** A gang's leader changed: elected (the first leader, or after the old one left or died) or overthrown. */
export interface GangLeaderEvent {
  type: 'gang-leader';
  day: number;
  marketId: null;
  /** The new leader. */
  ownerId: string;
  gangId: string;
  gangName: string;
  /** The leader before, if there was one. */
  previousId: string | null;
  reason: 'elected' | 'overthrown';
}

/** A gang voted for its boss, with someone standing against them (gangElections.ts). */
export interface GangVoteEvent {
  type: 'gang-vote';
  day: number;
  marketId: null;
  /** The winner. */
  ownerId: string;
  gangId: string;
  gangName: string;
  /** The boss before. The same as the winner if they kept the job. */
  previousId: string;
  /** Everyone who stood, the winner first. */
  tally: { id: string; votes: number }[];
  /** The members NPC candidates leaned on for their votes. */
  leaned: { byId: string; id: string }[];
}

/** Someone tried to take a gang from its boss (gangElections.ts). The loser is robbed and thrown out. */
export interface GangCoupEvent {
  type: 'gang-coup';
  day: number;
  marketId: null;
  /** The plotter. */
  ownerId: string;
  bossId: string;
  gangId: string;
  gangName: string;
  won: boolean;
  /** Coins taken from the loser, into the gang's kitty. */
  robbed: number;
}

/** What a gang sold of its joke goods in an evening, reported once a week (jokeGoods.ts). */
export interface JokeGoodsEvent {
  type: 'joke-goods';
  day: number;
  marketId: null;
  /** The gang's boss, if it has one. */
  ownerId: string | null;
  gangId: string;
  gangName: string;
  /** In coins. */
  sold: GoodsSold;
}

/** News of a gang war (gangWars.ts). */
export interface GangWarEvent {
  type: 'gang-war';
  day: number;
  marketId: null;
  act: 'declared' | 'joined' | 'paid-off' | 'night' | 'won' | 'called-off';
  /** The attackers' boss, if they have one. */
  ownerId: string | null;
  /** Where it's fought. */
  townId: string;
  attackerId: string;
  attackerName: string;
  defenderId: string;
  defenderName: string;
  /** Declared: the first night of fighting. */
  startsDay?: number;
  /** Joined: the side joined; night and won: the side that won. */
  side?: WarSide;
  /** Joined: the gang, and its share of the turf in percent. */
  allyId?: string;
  allyName?: string;
  percent?: number;
  /** Paid off: who paid. */
  payerId?: string;
  /** Paid off: the price. Won: what the losing members gave up. */
  coins?: number;
  /** Nights won so far. */
  score?: Record<WarSide, number>;
  /** The businesses wrecked that night. */
  wrecked?: string[];
  /** Won: the losing boss, how many members were forced to join the winners, and the businesses whose protection changed hands. */
  loserBossId?: string;
  joined?: number;
  turf?: number;
}

/** A smuggler's run was searched by the police or hijacked by a gang (smugglerProtection.ts). */
export interface SmugglingEvent {
  type: 'smuggling';
  day: number;
  marketId: null;
  /** The smuggler. */
  ownerId: string;
  townId: string;
  itemId: string;
  quantity: number;
  outcome: 'busted' | 'robbed' | 'looked-away';
  officerId?: string;
  gangId?: string;
  gangName?: string;
  /** The fine paid, or the bribe. */
  coins: number;
}

/** A gang where nobody was providing fell apart. */
export interface GangDisbandedEvent {
  type: 'gang-disbanded';
  day: number;
  marketId: null;
  /** Its leader. */
  ownerId: string;
  gangId: string;
  gangName: string;
  memberIds: string[];
}

export type WorldEvent =
  | PresidentialElectionEvent
  | SpecialTaxesEvent
  | ToxicCloudEvent
  | UprisingEvent
  | AssassinationEvent
  | AvengerEvent
  | PlayerCaughtEvent
  | RentSetEvent
  | BornEvent
  | PassedAwayEvent
  | PoliceChangeEvent
  | PolicePayEvent
  | GangLeaderEvent
  | GangVoteEvent
  | SmugglingEvent
  | GangWarEvent
  | JokeGoodsEvent
  | GangCoupEvent
  | ThreatEvent
  | ShareBoughtEvent
  | SaleOfferEvent
  | BuildingOfferEvent
  | RepairedEvent
  | BusinessLoanEvent
  | DividendEvent
  | KickedOutEvent
  | LeftGangEvent
  | ChangedTradeEvent
  | BankTakenOverEvent
  | LuxurySalesEvent
  | CreatureSoldEvent
  | BlackMarketSalesEvent
  | MediaSalesEvent
  | HomeBoughtEvent
  | HomeLostEvent
  | PropertyBoughtEvent
  | CouncilJobEvent
  | AllowancePaidEvent
  | KilledEvent
  | GangDisbandedEvent
  | MovedAwayEvent
  | ArrivedEvent
  | MovedEvent
  | CameOfAgeEvent
  | ShopClosedEvent
  | ShopOpenedEvent
  | InvestigationEvent
  | ReleasedEvent
  | MarketDayEvent
  | ProtectionEvent
  | PoliceOfferEvent
  | PoliceVisitEvent
  | BuyoutOfferEvent
  | BargainOfferedEvent
  | BusinessBoughtEvent
  | BuildingStartedEvent
  | BuildingFinishedEvent
  | LandClearedEvent
  | BuildingAbandonedEvent
  | JobEvent
  | JoinedGangEvent
  | CatcherEvent
  | GuardFightEvent
  | StolenGuardEvent
  | KennelEvent
  | PitNightEvent
  | GangFormedEvent
  | ShopClaimedEvent
  | ElectionDayEvent
  | CouncilElectionEvent;

/**
 * A new world, generated from the seed: every town filled by the same
 * rules (see worldGenerator.ts). By default the Tin Street story seed gives
 * the tutorial's people their hand-written identities; pass `story: null`
 * for a world where everyone is generated.
 */
export function createWorldState(
  seed: number,
  options: { story?: StorySeed | null; towns?: readonly string[]; guaranteed?: boolean; vampires?: boolean; economy?: EconomyId } = {},
): WorldState {
  useEconomy(options.economy);
  const towns = [...(options.towns ?? Object.keys(TOWNS))].sort();
  for (const id of towns) if (!TOWNS[id]) throw new Error(`Unknown town: ${id}`);
  const generated = generateWorld(seed >>> 0, options.story === undefined ? TIN_STREET_STORY : options.story, towns);
  // Experiment: at least one of each storefront business kind from the start (see guaranteedBusinesses.ts).
  if (options.guaranteed) guaranteeBusinesses(generated, seed >>> 0, towns);
  const shipping = startingHubs(towns, generated.people, seed >>> 0);
  const world: WorldState = {
    day: 1,
    towns,
    msIntoDay: 0,
    rngSeed: seed >>> 0,
    people: generated.people,
    spending: startingSpending(generated.people),
    departed: {},
    markets: generated.markets,
    gangs: generated.gangs,
    officers: generated.officers,
    politicians: generated.politicians,
    councils: Object.fromEntries(towns.map((t) => [t, createCouncil()])),
    property: {},
    banks: Object.fromEntries(Object.values(generated.markets).flatMap((m) => (m.kind === 'bank' ? [[m.id, createVault(BANK_RULES.startingMoney)]] : []))),
    // A port on the east coast, owned by someone who isn't rich (2026-12-08). None if the coast's town isn't in this world.
    ...(Object.keys(shipping).length > 0 ? { shipping } : {}),
    events: [],
    ...(options.economy ? { economy: options.economy } : {}),
  };
  // The game's own new worlds: a few dozen people own nearly every building (the user, 2026-12-30).
  return options.vampires ? withVampires(world) : world;
}

/**
 * Money that came into the world from outside, or left it, during a day,
 * by what it was for (e.g. "rent", "passing trade"). Everything else that
 * happens to money is someone paying someone else inside the world, so the
 * world's total money changes by exactly in minus out. See healthChecks.ts.
 */
export interface MoneyFlows {
  in: Record<string, number>;
  out: Record<string, number>;
}

function createMoneyFlows(): MoneyFlows {
  return { in: {}, out: {} };
}


/**
 * Lets real time pass. Runs one simulated day for every full day of time
 * that has passed, and returns the new state plus the events those days
 * produced (empty if no day ended).
 */
export function advanceTime(world: WorldState, ms: number): { world: WorldState; events: WorldEvent[] } {
  let next: WorldState = { ...world, msIntoDay: world.msIntoDay + Math.max(0, ms) };
  const events: WorldEvent[] = [];
  while (next.msIntoDay >= DAY_LENGTH_MS) {
    const ended = endDay({ ...next, msIntoDay: next.msIntoDay - DAY_LENGTH_MS });
    next = ended.world;
    events.push(...ended.events);
  }
  return { world: next, events };
}


/**
 * A business changes hands for `price`, paid from the buyer's pocket (which
 * must hold it) to the seller's: the buyer leaves any job to run it (and a
 * gang member's becomes a front), the seller loses the home above it and,
 * owning nothing else, their living; the gangs and the police start afresh
 * with the new owner, and the new owner reviews the staff. Partners keep
 * their shares, except a buyer's, which their ownership replaces. Changes
 * the records given (the caller's own copies) and returns what happened.
 */
export function handOverBusiness(
  records: {
    people: Record<string, PersonState>;
    markets: Record<string, FoodMarketState>;
    gangs: Record<string, GangState>;
    officers: Record<string, OfficerState>;
    councils: Record<string, CouncilState>;
  },
  marketId: string,
  buyerId: string,
  price: number,
  day: number,
): WorldEvent[] {
  const { people, markets, gangs, officers, councils } = records;
  const investorRoles = new Set(['unemployed', 'worker']);
  const market = markets[marketId];
  const sellerId = market.ownerId;
  const seller = personOf(people, sellerId);
  const lostHome = seller.homeId === market.buildingId;
  const events: WorldEvent[] = [];
  for (const other of Object.keys(markets)) {
    const workers = markets[other].workers.filter((w) => w.personId !== buyerId);
    if (workers.length !== markets[other].workers.length) markets[other] = { ...markets[other], workers };
  }
  const buyer = people[buyerId];
  people[buyerId] = { ...buyer, bank: buyer.bank - price, ...(investorRoles.has(buyer.role) ? { role: 'shop-owner' as const } : {}) };
  // The transfer tax: the seller's proceeds less the tax, which goes to the town's council.
  const tax = transferTaxOn(price);
  const town = townOfBuilding(market.buildingId);
  people[sellerId] = { ...seller, bank: seller.bank + price - tax, ...(lostHome ? { homeless: true, homeId: null } : {}) };
  if (tax > 0) councils[town] = { ...(councils[town] ?? createCouncil()), treasury: (councils[town]?.treasury ?? 0) + tax };
  // (The new owner runs it their own way: whatever the old one set by hand goes.)
  const { partners, setPrice: _price, setWage: _wage, cutPercent: _cut, staffByHand: _byHand, dispute: _dispute, terms: _terms, grudge: _grudge, ...sold } = markets[marketId];
  // (The player's guard comes home with them; anyone else's goes with the business.)
  const { guard, ...unguarded } = sold;
  const rest = guard && isPlayer(sellerId) ? unguarded : sold;
  if (guard && isPlayer(sellerId)) people[sellerId] = takenHome(people[sellerId], guard, MAX_PARTY_SIZE);
  const { [buyerId]: _theirs, ...others } = partners ?? {};
  markets[marketId] = { ...rest, ownerId: buyerId, ...(Object.keys(others).length > 0 ? { partners: others } : {}) };
  for (const gangId of Object.keys(gangs)) {
    gangs[gangId] = newOwner(gangs[gangId], marketId);
    if (buyer.role === 'gang-member') {
      const { [marketId]: _front, ...rackets } = gangs[gangId].rackets;
      gangs[gangId] = { ...gangs[gangId], rackets };
    }
  }
  for (const officerId of Object.keys(officers)) officers[officerId] = newOwnerOnBeat(officers[officerId], marketId);
  // The seller is out of work, unless they own another business, run with a gang, or sit on the council.
  const stillOwns = Object.values(markets).some((m) => m.ownerId === sellerId);
  if (!stillOwns && seller.role === 'shop-owner') people[sellerId] = { ...people[sellerId], role: 'unemployed' };
  events.push({ type: 'business-bought', day, marketId, ownerId: sellerId, buyerId, price, lostHome });
  // The new owner reviews the staff.
  const reviewed = reviewStaffForNewOwner(markets[marketId], NECESSITY_JOBS[markets[marketId].kind] !== undefined);
  markets[marketId] = reviewed.market;
  for (const change of reviewed.changes) {
    if (change.change === 'fired') people[change.personId] = { ...personOf(people, change.personId), role: 'unemployed' };
    events.push({
      type: 'job',
      day,
      marketId,
      ownerId: buyerId,
      workerId: change.personId,
      change: change.change === 'fired' ? 'fired-by-new-owner' : 'pay-cut',
      wage: change.wage,
    });
  }
  return events;
}

/**
 * Finishes the current day: every food market trades and pays its
 * workers, its owner decides what to do next, settles up with their bank
 * account, and hires or lets someone go. Then each gang notes what its
 * target markets earned and, if a collection is due, comes to collect.
 * Then politicians look for owners who had bad news today and offer to buy
 * them out. Then careers: gangs share out their takings, struggling people
 * decide whether to turn to crime, gangs take them on or new ones form, and
 * gangs claim new shops. Last, everyone pays their living costs (gang
 * members living at their gang's house stay free), and the day counter
 * moves on.
 */
export function endDay(dawn: WorldState): { world: WorldState; events: WorldEvent[]; money: MoneyFlows; food: FoodFlows } {
  useEconomy(dawn.economy);
  const ended = playOutDay(dawn);
  // Gang wars are fought once everything else is done, on the world as the day left it (gangWars.ts).
  const night = runWars(ended.world);
  // Then anybody who's been paid to do away with somebody (assassins.ts).
  const hits = runContracts(night.world);
  const found = runAvengers(hits.world);
  const moved = assassinsMoveOn(found.world);
  const held = keepStolenGuards(runDisputes(moved.world));
  const stirred = stirUprising(held.world);
  const events = [...night.events, ...hits.events, ...found.events, ...moved.events, ...held.events, ...stirred.events];
  const all = events.length === 0 ? ended.events : [...ended.events, ...events];
  // Each town remembers the best of it, for its paper and its gossips (townStories.ts).
  return { ...ended, world: keepStories(dawn, stirred.world, all), events: all };
}

/** Everything in a day but the gang wars. */
function playOutDay(dawn: WorldState): { world: WorldState; events: WorldEvent[]; money: MoneyFlows; food: FoodFlows } {
  // Repairs get a day further on before anything else happens: the council
  // crews' (from before builder firms did them), and businesses whose
  // builders laid the last load yesterday open again.
  const finished = Object.entries(dawn.repairs ?? {}).filter(([, job]) => repairDone(job)).map(([id]) => id);
  const mended = (id: string, m: FoodMarketState) => (finished.includes(id) ? { ...m, wrecked: false } : repairProgress(m));
  const stillGoing = Object.fromEntries(Object.entries(dawn.repairs ?? {}).filter(([id]) => !finished.includes(id)));
  const { repairs: _yesterday, ...rest } = dawn;
  const dawnWorld: WorldState = {
    ...rest,
    markets: Object.fromEntries(Object.entries(dawn.markets).map(([id, m]) => [id, mended(id, m)])),
    ...(Object.keys(stillGoing).length > 0 ? { repairs: stillGoing } : {}),
  };
  // A council clinic opens or closes at dawn (see clinicSimulation.ts), before anything else happens that day.
  const clinicDay = councilClinics(dawnWorld);
  const staffed = staffPolice(clinicDay.world);
  const world = staffed.world;
  const money = createMoneyFlows();
  /** Food flows for the world report (see foodStats.ts). */
  const food = emptyFoodFlows();
  const random = new SeededRandom(world.rngSeed);
  const roll = () => random.next();
  // Creatures' comings and goings (catchers, owners' upkeep and trade) draw from their own stream, so they don't shift the rest of the day's luck.
  const creatureRandom = new SeededRandom((world.rngSeed ^ 0x9e3779b9) >>> 0);
  const creatureRoll = () => creatureRandom.next();
  const markets: Record<string, FoodMarketState> = {};
  let people: Record<string, PersonState> = { ...world.people };
  let gangs: Record<string, GangState> = { ...world.gangs };
  const events: WorldEvent[] = [...clinicDay.events, ...staffed.events];

  // Each town's food money is shared out among its open shops, by how
  // appealing each one is; what isn't spent waits for tomorrow.
  // (A town with no open shop buys at the nearest town that has one; see routeToShops.)
  const spending: Record<string, number> = routeToShops(world.spending, world.markets, world.towns);
  const budgets = shareSpending(world.markets, spending, world.campaigns ?? {}, world.day);
  /** Towns where a shop wanted to hire today and found nobody. */
  const townsNeedingWorkers = new Set<string>();

  // The councils, which take in rent, payments, sales tax and repair bills through the day.
  const councils: Record<string, CouncilState> = { ...world.councils };
  const council = (townId: string) => (councils[townId] ??= createCouncil());
  /** What each council takes in today. */
  const councilIncome: Record<string, number> = {};
  const payCouncil = (townId: string, coins: number) => {
    councils[townId] = { ...council(townId), treasury: council(townId).treasury + coins };
    councilIncome[townId] = (councilIncome[townId] ?? 0) + coins;
  };

  // What a builder firm charges for each load it lays (see BUILDING_INDUSTRY): the building price where it stands today.
  const loadPriceToday = world.prices?.building ?? BUILDING_INDUSTRY.price;

  // Buildings people own; everything else is the council's. A business pays
  // its rent to whoever owns its building: a person, or the council.
  const property: Record<string, PropertyState> = { ...world.property };
  /** Buildings put up on plots, and those going up (construction). */
  const built: Record<string, BuiltBuilding> = { ...(world.built ?? {}) };
  /** Each county's upkeep pot (see HOME_RULES.upkeepSharePercent): laid by its builders today, topped up by today's rents. */
  const upkeep: Record<string, number> = { ...(world.upkeep ?? {}) };
  const sites: Record<string, BuildingSite> = { ...(world.sites ?? {}) };
  /** Repairs builder firms are doing, by the wrecked business's id (see constructionSimulation.ts). */
  const repairs: Record<string, RepairJob> = { ...(world.repairs ?? {}) };
  /**
   * A wrecked business's owner calls in the county's least busy builder firm
   * (or books the job for when there is one), once the till and their
   * savings cover the estimate (`decided`: the owner already chose to).
   */
  const orderRepair = (business: FoodMarketState, decided = false) => {
    if (!business.wrecked || underRepair(business) || repairs[business.id]) return;
    if (!decided && business.cash + Math.max(0, personOf(people, business.ownerId).bank) + inTheBank(business.ownerId) < repairBill(business)) return;
    const townId = townOfBuilding(business.buildingId);
    const county = countyOf(townId);
    const firms = Object.values(world.markets).filter((m) => m.kind === 'builder' && countyOf(townOfBuilding(m.buildingId)) === county);
    const firm = leastBusy(firms, sites, repairs);
    const perLoad = loadPrice;
    repairs[business.id] = { builderId: firm?.id ?? null, loads: repairLoads(repairBill(business), perLoad), laid: 0, pricePerLoad: perLoad, startedDay: world.day };
  };
  /** Each town's rent level today (percent of the usual), from how things stood this morning. */
  const rents = rentLevels(world.towns, world.people, world.markets, world.gangs, built);
  // The living wage (the user, 2026-12-10): no chain business pays less than a meal, a room at its town's rent, and a little
  // over. Prices are floored by the living wage at the average rent.
  const mealToday = tillPrice(FOOD_INDUSTRY, world.prices?.food ?? FOOD_INDUSTRY.price);
  const livingWageIn = (townId: string) => livingWage(mealToday, rents.get(townId) ?? 100);
  const averageRent = rents.size === 0 ? 100 : [...rents.values()].reduce((a, b) => a + b, 0) / rents.size;
  const minWageToday = livingWage(mealToday, averageRent);
  const loadPrice = loadPriceOn(world.prices, rents);
  /** Coins from a building's council sale: into the treasury, but not counted as income (so the council doesn't hire on a one-off). */
  const councilSale = (townId: string, coins: number) => {
    councils[townId] = { ...council(townId), treasury: council(townId).treasury + coins };
  };

  // The banks: their vaults, their depositors' accounts, and the income
  // (interest and rent) waiting for them to settle up.
  // (Each bank's accounts are copied once and then changed in place: there's one for nearly everyone.)
  const banks: Record<string, BankVault> = Object.fromEntries(Object.entries(world.banks).map(([id, b]) => [id, { ...b, accounts: { ...b.accounts } }]));
  /** Which banks each person has an account at. */
  const accountsOf = new Map<string, string[]>();
  for (const bankId of Object.keys(banks).sort()) {
    for (const personId of Object.keys(banks[bankId].accounts)) accountsOf.set(personId, [...(accountsOf.get(personId) ?? []), bankId]);
  }
  const bankIncome = (bankId: string, coins: number) => {
    banks[bankId] = { ...banks[bankId], income: banks[bankId].income + coins };
  };
  /** What someone has in the bank. */
  const inTheBank = (personId: string) => (accountsOf.get(personId) ?? []).reduce((sum, b) => sum + (banks[b].accounts[personId] ?? 0), 0);
  const lend = (bankId: string, amount: number): void => {
    banks[bankId] = { ...banks[bankId], vault: banks[bankId].vault - amount };
  };
  /** Takes up to `want` coins out of someone's accounts, as far as the banks' vaults allow; returns what came out (for the caller to put in their pocket). */
  const takeOut = (personId: string, want: number): number => {
    let got = 0;
    for (const bankId of accountsOf.get(personId) ?? []) {
      if (got >= want) break;
      const bank = banks[bankId];
      // (An account already removed, when it was taken down to nothing, has no balance to take from.)
      if ((bank.accounts[personId] ?? 0) <= 0) continue;
      const out = Math.max(0, Math.min(want - got, bank.accounts[personId] ?? 0, bank.vault));
      bank.vault -= out;
      bank.accounts[personId] -= out;
      if (bank.accounts[personId] <= 0) delete bank.accounts[personId];
      got += out;
    }
    if (got > 0) accountsOf.set(personId, (accountsOf.get(personId) ?? []).filter((b) => banks[b].accounts[personId]));
    return got;
  };
  /** Takes up to `want` coins out of someone's accounts and into their pocket. */
  const withdrawFor = (personId: string, want: number): void => {
    const got = takeOut(personId, want);
    if (got > 0) people[personId] = { ...people[personId], bank: people[personId].bank + got };
  };
  /** Puts what someone has beyond their cash in hand into the nearest bank, or tops their cash back up from their accounts. */
  const settleAccount = (personId: string) => {
    const cash = people[personId].bank;
    if (cash < BANK_RULES.cashOnHand) {
      if (accountsOf.has(personId)) withdrawFor(personId, BANK_RULES.cashOnHand - cash);
      return;
    }
    const bankId = bankFor(people[personId].townId);
    if (!bankId || cash === BANK_RULES.cashOnHand) return;
    banks[bankId].vault += cash - BANK_RULES.cashOnHand;
    banks[bankId].accounts[personId] = (banks[bankId].accounts[personId] ?? 0) + cash - BANK_RULES.cashOnHand;
    people[personId] = { ...people[personId], bank: BANK_RULES.cashOnHand };
    const held = accountsOf.get(personId) ?? [];
    if (!held.includes(bankId)) accountsOf.set(personId, [...held, bankId]);
  };
  // Each town's bank: the one in town, or else the nearest by road.
  const bankInTown = new Map<string, string>();
  for (const id of Object.keys(world.markets).sort()) {
    const town = townOfBuilding(world.markets[id].buildingId);
    if (world.markets[id].kind === 'bank' && !bankInTown.has(town)) bankInTown.set(town, id);
  }
  const nearestBank = new Map<string, string | null>();
  const bankFor = (townId: string): string | null => {
    if (!nearestBank.has(townId)) {
      const town = bankInTown.has(townId) ? townId : nearestTowns(townId, world.towns).find((t) => bankInTown.has(t));
      nearestBank.set(townId, town ? bankInTown.get(town)! : null);
    }
    return nearestBank.get(townId)!;
  };

  /** The nearest bank with this much to lend someone in a town, or null if none has. */
  const lenderWith = (townId: string, amount: number): string | null => {
    const nearest = bankFor(townId);
    if (!nearest || canLend(banks[nearest], amount)) return nearest;
    return nearestTowns(townId, world.towns).map((t) => bankInTown.get(t)).find((b): b is string => b !== undefined && canLend(banks[b], amount)) ?? null;
  };

  /** Rent to a building's owner: a person, a bank, or (if nobody has bought it) the town's council. */
  const payLandlord = (landlordId: string | null | undefined, townId: string, coins: number) => {
    if (landlordId && people[landlordId]) people[landlordId] = { ...people[landlordId], bank: people[landlordId].bank + coins };
    else if (landlordId && banks[landlordId]) bankIncome(landlordId, coins);
    else payCouncil(townId, coins);
  };
  // A business pays its rent to whoever owns its building.
  const payRent = (buildingId: string, coins: number) => payLandlord(property[buildingId]?.ownerId, townOfBuilding(buildingId), coins);

  // THE FOOD CHAIN (2026-12-10, see chainEngine.ts): the shops sell what their townsfolk pay for, at the food price; each
  // coin is shared up the chain (farm 40%, warehouse 20%, depot 15%, shop 25%); every business pays its rent and workers,
  // staffs for the items it handled, and moves its wage. Nothing is stocked or trucked.
  const foodPriceToday = world.prices?.food ?? FOOD_INDUSTRY.price;
  const mealPrice = tillPrice(FOOD_INDUSTRY, foodPriceToday);

  // Each town's people, for working out how its townsfolk feel about a shop's owner.
  const townsfolkByTown = new Map<string, string[]>();
  for (const id of Object.keys(world.people).sort()) {
    const list = townsfolkByTown.get(world.people[id].townId);
    if (list) list.push(id);
    else townsfolkByTown.set(world.people[id].townId, [id]);
  }
  // Ports and railroads take each business's export fee (2026-12-08): the fees collected today, by hub id.
  const hubList = Object.values(world.shipping ?? {}).sort((a, b) => a.id.localeCompare(b.id));
  const hubFees: Record<string, number> = {};

  // Out of work, as a percent of everyone holding or looking for a job, by county: wages come down while it's high.
  // (Vampires never look for one: counted here, two dozen idle landlords read as a slump that never ended, 2026-12-30.)
  const labourIn = new Map<string, { jobless: number; all: number }>();
  for (const p of Object.values(world.people)) {
    if ((p.role !== 'unemployed' && p.role !== 'worker') || p.vampire) continue;
    const county = countyOf(p.townId);
    const row = labourIn.get(county) ?? { jobless: 0, all: 0 };
    row.all += 1;
    if (p.role === 'unemployed') row.jobless += 1;
    labourIn.set(county, row);
  }
  const joblessPercentIn = (county: string) => {
    const row = labourIn.get(county);
    return row && row.all > 0 ? (100 * row.jobless) / row.all : 0;
  };
  const worldLabour = [...labourIn.values()].reduce((sum, r) => ({ jobless: sum.jobless + r.jobless, all: sum.all + r.all }), { jobless: 0, all: 0 });
  const worldJoblessPercent = worldLabour.all > 0 ? (100 * worldLabour.jobless) / worldLabour.all : 0;

  // The shops sell: each to its share of its town's food money, at its price (a loved owner charges friends less).
  const tillSales: Record<string, TillSale> = {};
  for (const id of Object.keys(world.markets).sort()) {
    const shop = world.markets[id];
    if (shop.kind !== 'shop') continue;
    const town = townOfBuilding(shop.buildingId);
    if (isShut(shop)) {
      tillSales[id] = { coins: 0, items: 0 };
      continue;
    }
    const goodwill = goodwillOf(world.relationships ?? {}, shop.ownerId, townsfolkByTown.get(town) ?? []);
    const price = Math.max(1, priceForTownsfolk(shop.setPrice ?? mealPrice, goodwill));
    const items = Math.floor(Math.max(0, budgets[id] ?? 0) / price);
    spending[town] = (spending[town] ?? 0) - items * price;
    tillSales[id] = { coins: items * price, items };
  }

  // Who is looking for work today, by county: the chain hires from them (its own county first).
  const seekersIn = new Map<string, string[]>();
  const allSeekers: string[] = [];
  for (const id of Object.keys(people).sort()) {
    if (people[id].role !== 'unemployed' || !isHireable(people[id]) || isPlayer(id)) continue;
    const county = countyOf(people[id].townId);
    seekersIn.set(county, [...(seekersIn.get(county) ?? []), id]);
    allSeekers.push(id);
  }
  const takenToday = new Set<string>();
  // (Still looking when picked: the list is drawn up in the morning, and a bank or store may have hired someone since.)
  const stillLooking = (s: string) => !takenToday.has(s) && people[s]?.role === 'unemployed' && isHireable(people[s]);
  const findSeeker = (county: string): string | null => {
    const near = (seekersIn.get(county) ?? []).filter(stillLooking);
    const pool = near.length > 0 ? near : allSeekers.filter(stillLooking);
    if (pool.length === 0) return null;
    const chosen = pool[Math.min(pool.length - 1, Math.floor(roll() * pool.length))];
    takenToday.add(chosen);
    return chosen;
  };
  // Every business on the chain engine as it stands during the day: a worker hired away from one leaves it at once.
  const chainNow: Record<string, FoodMarketState> = {};
  for (const id of Object.keys(world.markets)) if (chainOf(world.markets[id])) chainNow[id] = world.markets[id];
  /**
   * With nobody out of work, a business short of workers hires one away from a chain business in its county that pays
   * less (2026-12-10, as in the calculator: workers take the best-paying jobs). The lowest-paid goes first.
   */
  const hireAway = (hirerId: string, county: string, pay: number): string | null => {
    let best: { from: string; worker: Worker } | null = null;
    for (const fromId of Object.keys(chainNow).sort()) {
      const from = chainNow[fromId];
      if (fromId === hirerId || from.staffByHand || countyOf(townOfBuilding(from.buildingId)) !== county) continue;
      for (const w of from.workers) {
        if (isPlayer(w.personId) || w.wage >= pay) continue;
        if (!best || w.wage < best.worker.wage) best = { from: fromId, worker: w };
      }
    }
    if (!best) return null;
    const { from, worker } = best;
    const left = { ...chainNow[from], workers: chainNow[from].workers.filter((w) => w !== worker) };
    chainNow[from] = left;
    if (markets[from]) markets[from] = { ...markets[from], workers: markets[from].workers.filter((w) => w.personId !== worker.personId) };
    events.push({ type: 'job', day: world.day, marketId: from, ownerId: left.ownerId, workerId: worker.personId, change: 'left', wage: worker.wage });
    return worker.personId;
  };

  // Coffee perks a town's workers up (2026-12-23): how much, by the cups its cafés have been selling.
  const cupsIn = new Map<string, number>();
  for (const m of Object.values(world.markets)) if (m.kind === 'cafe' && !m.wrecked) cupsIn.set(townOfBuilding(m.buildingId), (cupsIn.get(townOfBuilding(m.buildingId)) ?? 0) + (m.handled ?? 0));
  const livingIn = new Map<string, number>();
  for (const p of Object.values(world.people)) livingIn.set(p.townId, (livingIn.get(p.townId) ?? 0) + 1);
  const boostIn = (town: string) => coffeeBoost(cupsIn.get(town) ?? 0, livingIn.get(town) ?? 0);

  /**
   * One industry's day on the chain engine (see chainEngine.ts): its tills' sales are shared up the chain; every
   * business in it pays its tax (tills only), rent and workers, settles with its owner, staffs for what it handled and
   * moves its wage. `price` is the till's price today; `taxOn` the tax on a till's takings (paid to its town);
   * `neededAt` can set a business's workforce another way (a builder staffs for the work booked, not the work done);
   * `afterTill` reports a till's day. Returns whether any link was short of workers, which raises the price tomorrow.
   */
  const settleChain = (
    industry: IndustryRule,
    price: number,
    sales: Readonly<Record<string, TillSale>>,
    options: {
      taxOn?: (coins: number, town: string) => number;
      neededAt?: (business: FoodMarketState, handled: number) => number | undefined;
      afterTill?: (id: string, day: { business: FoodMarketState; wages: number; banked: number; cash: number; ownerBank: number }) => void;
    } = {},
  ): number => {
    const takes = shareUpChain(industry, chainNow, sales);
    const till = tillLink(industry);
    // Workers the industry needed today, and had, across the world: its price rises only when it's short overall.
    let neededAll = 0;
    let haveAll = 0;
    for (const id of Object.keys(chainNow).sort()) {
      const link = linkFor(industry, chainNow[id]);
      if (!link) continue;
      const isTill = link === till;
      const take = takes[id] ?? { coins: 0, items: 0 };
      const town = townOfBuilding(chainNow[id].buildingId);
      const county = countyOf(town);
      let business: FoodMarketState = { ...chainNow[id], ...(isTill ? { price: chainNow[id].setPrice ?? price, regulars: take.items } : {}) };
      // (Strikers aren't paid.)
      const onStrike = business.dispute?.kind === 'strike';
      const wages = onStrike ? 0 : wageBill(business);
      // Tax on what the till sold goes to the town council.
      const tax = isTill && options.taxOn ? options.taxOn(sales[id]?.coins ?? 0, town) : 0;
      payCouncil(town, tax);
      payRent(business.buildingId, business.rent);
      for (const worker of onStrike ? [] : business.workers) {
        const person = personOf(people, worker.personId);
        people[worker.personId] = { ...person, bank: person.bank + paidOf(worker) };
      }
      const profit = take.coins - business.rent - wages - tax;
      business = { ...business, cash: business.cash + profit };
      // Wrecked: the owner calls in a builder firm once they can cover the repair.
      orderRepair(business);
      const owner = personOf(people, business.ownerId);
      // The owner keeps a few days of rent and wages in the till, and takes the rest (or covers a debt from savings).
      const settled = settleWithOwner(business, owner.bank, (business.rent + wages) * FOOD_CHAIN_RESERVE_DAYS);
      people[business.ownerId] = { ...owner, bank: settled.ownerBank };

      // Staffing: one worker for each `itemsPerWorker` items it handles a day, the owner working besides.
      // (Nobody is hired or let go while there's a strike or boycott on, and the wage stays where it was.)
      const handled = business.dispute ? (business.handled ?? 0) : smoothedHandled(business.handled, take.items);
      const booked = business.wrecked ? undefined : options.neededAt?.(business, handled);
      const needed = business.wrecked ? 0 : business.dispute ? business.workers.length : (booked ?? workersNeeded(link, handled, boostIn(town)));
      let staffed: FoodMarketState = { ...rememberProfit(settled.market, profit), handled };
      const level = business.wageLevel ?? startingWage(business.kind);
      const payToday = staffed.setWage ?? wagePaid(level, livingWageIn(townOfBuilding(business.buildingId)));
      if (!staffed.staffByHand) {
        while (staffed.workers.length > needed) {
          const gone = letGo(staffed);
          staffed = gone.market;
          people[gone.worker.personId] = { ...personOf(people, gone.worker.personId), role: 'unemployed' };
          events.push({ type: 'job', day: world.day, marketId: id, ownerId: staffed.ownerId, workerId: gone.worker.personId, change: 'fired', wage: gone.worker.wage });
        }
        while (staffed.workers.length < needed) {
          const chosen = findSeeker(county) ?? hireAway(id, county, payToday);
          if (chosen === null) break;
          staffed = hire(staffed, chosen, payToday, world.day);
          people[chosen] = { ...personOf(people, chosen), role: 'worker' };
          events.push({ type: 'job', day: world.day, marketId: id, ownerId: staffed.ownerId, workerId: chosen, change: 'hired', wage: payToday });
        }
      }
      const short = staffed.workers.length < needed;
      neededAll += needed;
      haveAll += Math.min(needed, staffed.workers.length);
      if (short) {
        townsNeedingWorkers.add(town);
      }
      // The wage moves for tomorrow, and everyone here is paid it (unless the owner set the wage by hand).
      // (A business staffing for work booked, like a builder, can pay what that work will bring, not only what today's
      // short-handed crew brought in: each worker's loads at the till's price and its share.)
      const willBring = booked === undefined ? 0 : (needed * price * link.sharePercent * link.itemsPerWorker) / 100;
      const nextLevel = business.dispute ? level : nextWage(level, { short, coins: Math.max(take.coins, willBring), needed, profit, joblessPercent: joblessPercentIn(county), minWage: livingWageIn(townOfBuilding(business.buildingId)) });
      const pay = staffed.setWage ?? wagePaid(nextLevel, livingWageIn(townOfBuilding(business.buildingId)));
      staffed = { ...staffed, wageLevel: nextLevel, workers: staffed.workers.map((w) => (w.wage === pay ? w : { ...w, wage: pay })) };
      markets[id] = staffed;
      chainNow[id] = staffed;

      if (industry === FOOD_INDUSTRY) addFoodFlow(food, link.kind as FoodLink, { unitsOut: take.items, coinsIn: take.coins, wages, rent: business.rent, profit });
      if (isTill) options.afterTill?.(id, { business: staffed, wages, banked: settled.transfer, cash: settled.market.cash, ownerBank: settled.ownerBank });
      for (const gangId of Object.keys(gangs)) gangs[gangId] = watchMarket(gangs[gangId], id, profit);
    }
    return neededAll > 0 ? (100 * (neededAll - haveAll)) / neededAll : 0;
  };

  const foodShortPercent = settleChain(FOOD_INDUSTRY, mealPrice, tillSales, {
    taxOn: (coins, town) => salesTaxOn(coins, world.councils[town]),
    afterTill: (id, day) =>
      events.push({
        type: 'market-day',
        day: world.day,
        marketId: id,
        ownerId: day.business.ownerId,
        sold: tillSales[id]?.items ?? 0,
        turnedAway: 0,
        takings: tillSales[id]?.coins ?? 0,
        closed: world.markets[id].wrecked,
        action: 'carry-on',
        amount: 0,
        wages: day.wages,
        banked: day.banked,
        cash: day.cash,
        ownerBank: day.ownerBank,
      }),
  });
  // The food price moves for tomorrow: up if a link was short of workers anywhere, down while too many are out of work.
  const foodPriceTomorrow = nextPrice(FOOD_INDUSTRY, foodPriceToday, foodShortPercent, worldJoblessPercent, minWageToday);

  // Deposit interest (2026-12-08): each bank pays its depositors from its income, from the till into the vault and their
  // accounts, so nothing is made. A bank can only pay what it took in that day.
  for (const bankId of Object.keys(banks).sort()) {
    const bank = banks[bankId];
    if (!bank || bank.income <= 0) continue;
    const accounts = { ...bank.accounts };
    let paid = 0;
    for (const id of Object.keys(bank.accounts).sort()) {
      const due = Math.floor(((bank.accounts[id] ?? 0) * BANK_RULES.depositInterestBasisPointsPerDay) / 10_000);
      const give = Math.min(due, bank.income - paid);
      if (give <= 0) continue;
      accounts[id] = (accounts[id] ?? 0) + give;
      paid += give;
    }
    banks[bankId] = { ...bank, income: bank.income - paid, vault: bank.vault + paid, accounts };
  }

  // The banks settle up: the interest and rent they took in come into the
  // till, rent and the tellers' wages go out, the owner takes the profit
  // or covers the loss, and they take on or let go a teller. A wrecked
  // bank is repaired once it can pay.
  for (const id of Object.keys(world.markets).sort()) {
    if (world.markets[id].kind !== 'bank') continue;
    const income = banks[id]?.income ?? 0;
    banks[id] = { ...(banks[id] ?? createVault()), income: 0 };
    const wages = wageBill(world.markets[id]);
    let bank: FoodMarketState = { ...world.markets[id], cash: world.markets[id].cash + income - world.markets[id].rent - wages };
    payRent(bank.buildingId, bank.rent);
    for (const worker of bank.workers) {
      const person = personOf(people, worker.personId);
      people[worker.personId] = { ...person, bank: person.bank + paidOf(worker) };
    }
    orderRepair(bank);
    const owner = personOf(people, bank.ownerId);
    const settled = settleWithOwner(bank, owner.bank);
    people[bank.ownerId] = { ...owner, bank: settled.ownerBank };
    const profit = income - bank.rent - wages;
    const staffed = runStaffing(rememberProfit(settled.market, profit), people, world.day, roll);
    markets[id] = staffed.market;
    people = staffed.people;
    if (staffed.unfilled) townsNeedingWorkers.add(townOfBuilding(staffed.market.buildingId));
    events.push(...staffed.events);
    for (const gangId of Object.keys(gangs)) gangs[gangId] = watchMarket(gangs[gangId], id, profit);
  }

  /** Pays a business's workers their wages. */
  const payWorkers = (business: FoodMarketState) => {
    for (const worker of business.workers) {
      const person = personOf(people, worker.personId);
      people[worker.personId] = { ...person, bank: person.bank + paidOf(worker) };
    }
  };
  /** A wrecked business calls in a builder firm once the till and the owner's savings can cover it (see orderRepair). */
  const repairIfWrecked = (business: FoodMarketState): FoodMarketState => {
    orderRepair(business);
    return business;
  };
  /** A business settles up with its owner, remembers its profit, and takes on or lets go a worker. */
  const settleAndStaff = (business: FoodMarketState, profit: number, workload?: Workload) => {
    const owner = personOf(people, business.ownerId);
    const settled = settleWithOwner(business, owner.bank);
    people[business.ownerId] = { ...owner, bank: settled.ownerBank };
    const staffed = runStaffing(rememberProfit(settled.market, profit), people, world.day, roll, workload);
    markets[business.id] = staffed.market;
    people = staffed.people;
    if (staffed.unfilled) townsNeedingWorkers.add(townOfBuilding(staffed.market.buildingId));
    events.push(...staffed.events);
    for (const gangId of Object.keys(gangs)) gangs[gangId] = watchMarket(gangs[gangId], business.id, profit);
  };

  // LUXURY (2026-12-10, on the chain engine, see chainEngine.ts): people with savings to spare buy at the luxury stores
  // (their town's, or the nearest town's) at the luxury price. Each piece's coins are shared up the store's line in its
  // county: gold mines 40% and goldsmiths 35% for a jeweller, and so on. Nothing is stocked or trucked.
  const luxuryPriceToday = world.prices?.luxury ?? LUXURY_INDUSTRY.price;
  const piecePrice = tillPrice(LUXURY_INDUSTRY, luxuryPriceToday, minWageToday);
  /**
   * People spend an industry's share of their wants at its tills (2026-12-10, see spending.ts): at their town's, or the
   * nearest town's that has one, the cheaper drawing more buyers. As many whole items as their share buys, and a chance of
   * one more for what's left over, so on average they spend just their share. Returns what each till sold, and who
   * bought each item there.
   */
  const fromPay = payAsSavings(world);
  const buyWants = (industry: IndustryRule, price: number): { sales: Record<string, TillSale>; buyers: Record<string, string[]> } => {
    const till = tillLink(industry);
    const tillsIn = new Map<string, string[]>();
    for (const id of Object.keys(chainNow).sort()) {
      if (linkFor(industry, chainNow[id]) !== till) continue;
      const town = townOfBuilding(chainNow[id].buildingId);
      tillsIn.set(town, [...(tillsIn.get(town) ?? []), id]);
    }
    const sales: Record<string, TillSale> = {};
    const buyers: Record<string, string[]> = {};
    if (tillsIn.size === 0) return { sales, buyers };
    const nearest = new Map<string, string[]>();
    const tillsFor = (townId: string): string[] => {
      if (!nearest.has(townId)) {
        const town = tillsIn.has(townId) ? townId : nearestTowns(townId, world.towns).find((t) => tillsIn.has(t));
        nearest.set(townId, town ? tillsIn.get(town)! : []);
      }
      return nearest.get(townId)!;
    };
    const priceAt = (tillId: string) => chainNow[tillId].setPrice ?? price;
    for (const id of Object.keys(people).sort()) {
      if (people[id].jailedUntil !== null || isPlayer(id)) continue;
      const open = tillsFor(people[id].townId).filter((s) => !isShut(chainNow[s]));
      if (open.length === 0) continue;
      const tillId = pickWeighted(open.map((s) => ({ item: s, weight: luxuryAppeal(priceAt(s)) })), roll)!;
      const each = priceAt(tillId);
      const budget = wantsAt(industry.id, people[id].bank + inTheBank(id) + (fromPay.get(id) ?? 0)) / each;
      const items = Math.floor(budget) + (roll() < budget - Math.floor(budget) ? 1 : 0);
      if (items === 0) continue;
      if (people[id].bank < items * each) withdrawFor(id, items * each - people[id].bank);
      const bought = Math.min(items, Math.floor(Math.max(0, people[id].bank) / each));
      if (bought === 0) continue;
      people[id] = { ...people[id], bank: people[id].bank - bought * each };
      const sale = (sales[tillId] ??= { coins: 0, items: 0 });
      sale.coins += bought * each;
      sale.items += bought;
      buyers[tillId] = [...(buyers[tillId] ?? []), ...Array.from({ length: bought }, () => id)];
    }
    return { sales, buyers };
  };

  const { sales: luxurySales, buyers: luxuryBuyers } = buyWants(LUXURY_INDUSTRY, piecePrice);
  // Which piece each buyer took, for the news.
  const luxuryItems: Record<string, string[]> = {};
  for (const storeId of Object.keys(luxuryBuyers).sort()) {
    const line = chainNow[storeId].material;
    const goods = GOODS[line && isLuxuryLine(line) ? line : 'gold'];
    luxuryItems[storeId] = luxuryBuyers[storeId].map(() => goods[Math.min(goods.length - 1, Math.floor(roll() * goods.length))]);
  }
  const luxuryShortPercent = settleChain(LUXURY_INDUSTRY, piecePrice, luxurySales, {
    taxOn: (coins, town) => salesTaxOn(coins, world.councils[town]) + luxuryTaxOn(coins),
    afterTill: (id, day) => {
      if (!luxuryBuyers[id]) return;
      events.push({ type: 'luxury-sales', day: world.day, marketId: id, ownerId: day.business.ownerId, price: day.business.price, buyerIds: luxuryBuyers[id], items: luxuryItems[id] });
    },
  });
  const luxuryPriceTomorrow = nextPrice(LUXURY_INDUSTRY, luxuryPriceToday, luxuryShortPercent, worldJoblessPercent, minWageToday);

  // CLOTHING, TAVERNS, COFFEE AND THE REST (on the chain engine): people spend their shares of their wants there, and each
  // coin is shared up the chain (see STOREFRONT_INDUSTRIES). Each moves its price.
  const wantsPricesTomorrow: Record<string, number> = {};
  for (const industry of STOREFRONT_INDUSTRIES) {
    const today = world.prices?.[industry.id] ?? industry.price;
    const price = tillPrice(industry, today, minWageToday);
    const { sales } = buyWants(industry, price);
    const short = settleChain(industry, price, sales, { taxOn: (coins, town) => salesTaxOn(coins, world.councils[town]) });
    wantsPricesTomorrow[industry.id] = nextPrice(industry, today, short, worldJoblessPercent, minWageToday);
  }

  // BUILDING (2026-12-10, on the chain engine): builder firms lay loads at their repairs and sites, oldest first, the
  // owner or developer paying for each load as it goes in. A building with every load in is finished, and its developer
  // owns it. Each load's coins are shared with the county's stone quarries (30%) and brickworks (25%), so a builder never
  // runs out of bricks: a load laid was dug and fired behind it. A firm staffs for the work booked, not the work done.
  const builderSales: Record<string, TillSale> = {};
  // Upkeep (housing on the engine, the user, 2026-12-10): each county's pot, from yesterday's rents, buys loads of upkeep
  // work at today's price, shared evenly between the county's firms. A firm lays its share with the hands it has left
  // after repairs and sites; what isn't laid stays in the pot.
  const upkeepLoadsFor: Record<string, number> = {};
  {
    const firmsIn = new Map<string, string[]>();
    for (const id of Object.keys(chainNow).sort()) {
      if (chainNow[id].kind !== 'builder' || chainNow[id].wrecked) continue;
      const county = countyOf(townOfBuilding(chainNow[id].buildingId));
      firmsIn.set(county, [...(firmsIn.get(county) ?? []), id]);
    }
    for (const [county, ids] of firmsIn) {
      const loads = Math.floor((upkeep[county] ?? 0) / loadPrice);
      ids.forEach((id, i) => (upkeepLoadsFor[id] = Math.floor(loads / ids.length) + (i < loads % ids.length ? 1 : 0)));
    }
  }
  for (const id of Object.keys(chainNow).sort()) {
    if (chainNow[id].kind !== 'builder') continue;
    const firm = chainNow[id];
    let hands = crewPace(firm);
    let laid = 0;
    let takings = 0;
    // Repairs come first: the owner pays for each load from their own pocket.
    const fixes = Object.keys(repairs)
      .filter((r) => repairs[r].builderId === id && !repairDone(repairs[r]))
      .sort((a, b) => repairs[a].startedDay - repairs[b].startedDay || a.localeCompare(b));
    for (const marketId of fixes) {
      const job = repairs[marketId];
      const payerId = markets[marketId]?.ownerId ?? world.markets[marketId]?.ownerId;
      let loads = Math.min(hands, job.loads - job.laid);
      if (loads <= 0 || !payerId || !people[payerId]) continue;
      const due = loads * job.pricePerLoad;
      if (people[payerId].bank < due) withdrawFor(payerId, due - Math.max(0, people[payerId].bank));
      loads = Math.min(loads, Math.floor(Math.max(0, people[payerId].bank) / job.pricePerLoad));
      if (loads <= 0) continue;
      people[payerId] = { ...people[payerId], bank: people[payerId].bank - loads * job.pricePerLoad };
      takings += loads * job.pricePerLoad;
      hands -= loads;
      laid += loads;
      repairs[marketId] = { ...job, laid: job.laid + loads };
      if (repairDone(repairs[marketId])) events.push({ type: 'repaired', day: world.day, marketId, ownerId: payerId, builderId: id, price: job.loads * job.pricePerLoad });
    }
    const jobs = Object.keys(sites)
      .filter((s) => sites[s].builderId === id && !beingCleared(sites[s]))
      .sort((a, b) => sites[a].startedDay - sites[b].startedDay || a.localeCompare(b));
    for (const siteId of jobs) {
      const site = sites[siteId];
      const developerId = site.developerId;
      let loads = Math.min(hands, site.loads - site.laid);
      if (loads <= 0 || !people[developerId]) continue;
      // With mortgages, the bank pays most of each load as it's laid, and is owed it on the finished building.
      const lender = LOAN_RULES.buildDownPercent === null || isPlayer(developerId) ? null : (site.lenderId ?? bankFor(people[developerId].townId));
      // (A bank with nothing left to lend leaves the developer to pay for it all, or wait.)
      const lentPerLoad = lender && banks[lender] && canLend(banks[lender], loads * site.pricePerLoad) ? Math.floor((site.pricePerLoad * (100 - (LOAN_RULES.buildDownPercent ?? 100))) / 100) : 0;
      const ownPerLoad = site.pricePerLoad - lentPerLoad;
      const due = loads * ownPerLoad;
      if (people[developerId].bank < due) withdrawFor(developerId, due - Math.max(0, people[developerId].bank));
      loads = Math.min(loads, Math.floor(Math.max(0, people[developerId].bank) / ownPerLoad));
      if (loads <= 0) continue;
      people[developerId] = { ...people[developerId], bank: people[developerId].bank - loads * ownPerLoad };
      const borrowed = (site.borrowed ?? 0) + loads * lentPerLoad;
      if (lentPerLoad > 0) lend(lender!, loads * lentPerLoad);
      const onLoan = lentPerLoad > 0 ? { lenderId: lender!, borrowed } : {};
      takings += loads * site.pricePerLoad;
      hands -= loads;
      laid += loads;
      if (site.laid + loads < site.loads) {
        sites[siteId] = { ...site, laid: site.laid + loads, ...onLoan };
        continue;
      }
      delete sites[siteId];
      /** A finished building's share of what its developer borrowed, as a mortgage. */
      const mortgaged = (share: number): PropertyState => {
        if (borrowed === 0 || !lender || !banks[lender] || share === 0) return { ownerId: developerId, owed: 0, payment: 0, missed: 0 };
        const { owed, payment, ratePercent } = loanTerms(share, Math.max(...LOAN_RULES.termDays));
        return { ownerId: developerId, owed, payment, missed: 0, lenderId: lender, ratePercent };
      };
      if (readFloorsSiteId(siteId)) {
        // New floors on a high-rise: each storefront and home on them is the developer's.
        const floors = readFloorsSiteId(siteId)!;
        const units: string[] = [];
        for (let floor = floors.from; floor <= floors.to; floor++) units.push(...floorUnits(floors.baseId, floor));
        units.forEach((unit, i) => {
          built[unit] = { day: world.day };
          property[unit] = mortgaged(Math.floor(borrowed / units.length) + (i < borrowed % units.length ? 1 : 0));
        });
      } else {
        built[siteId] = { day: world.day };
        property[siteId] = mortgaged(borrowed);
      }
      events.push({ type: 'building-finished', day: world.day, marketId: id, ownerId: developerId, townId: townOfBuilding(siteId), buildingId: siteId });
    }
    const upkeepLoads = Math.min(hands, upkeepLoadsFor[id] ?? 0);
    if (upkeepLoads > 0) {
      const county = countyOf(townOfBuilding(firm.buildingId));
      upkeep[county] -= upkeepLoads * loadPrice;
      takings += upkeepLoads * loadPrice;
      hands -= upkeepLoads;
      laid += upkeepLoads;
    }
    builderSales[id] = { coins: takings, items: laid };
  }
  const buildingShortPercent = settleChain(BUILDING_INDUSTRY, loadPrice, builderSales, {
    // A firm staffs for its booked work and its share of the county's upkeep, a load a day for each hand.
    neededAt: (b) => (b.kind === 'builder' ? Math.min(BUILD_RULES.maxBuilders, buildersWanted(b.id, sites, repairs) + Math.ceil((upkeepLoadsFor[b.id] ?? 0) / BUILD_RULES.loadsPerBuilderPerDay)) : undefined),
  });
  // Clearing land (the user, 2026-12-31; see treeCompanies.ts): each tree company fells trees on the lots it's booked for,
  // oldest first, the landowner paying for each as it comes down. Their wood sales went through the chains above.
  for (const id of Object.keys(markets).sort()) {
    const company = markets[id];
    if (!isTreeCompany(company)) continue;
    let hands = fellingPace(company);
    let fees = 0;
    const lots = Object.keys(sites)
      .filter((s) => sites[s].clearing?.companyId === id && beingCleared(sites[s]))
      .sort((a, b) => sites[a].startedDay - sites[b].startedDay || a.localeCompare(b));
    for (const siteId of lots) {
      const { clearing, developerId } = sites[siteId];
      if (!clearing || !people[developerId] || hands <= 0) continue;
      const wanted = Math.min(hands, clearing.trees - clearing.cut);
      const due = wanted * clearing.pricePerTree;
      if (people[developerId].bank < due) withdrawFor(developerId, due - Math.max(0, people[developerId].bank));
      const felled = Math.min(wanted, Math.floor(Math.max(0, people[developerId].bank) / clearing.pricePerTree));
      if (felled <= 0) continue;
      people[developerId] = { ...people[developerId], bank: people[developerId].bank - felled * clearing.pricePerTree };
      fees += felled * clearing.pricePerTree;
      hands -= felled;
      sites[siteId] = { ...sites[siteId], clearing: { ...clearing, cut: clearing.cut + felled } };
      if (clearing.cut + felled === clearing.trees) {
        events.push({ type: 'land-cleared', day: world.day, marketId: id, ownerId: developerId, companyOwnerId: company.ownerId, townId: townOfBuilding(siteId), buildingId: siteId, price: clearing.trees * clearing.pricePerTree });
      }
    }
    if (fees > 0) markets[id] = { ...company, cash: company.cash + fees, profitHistory: [...company.profitHistory.slice(0, -1), (company.profitHistory.at(-1) ?? 0) + fees] };
  }
  const loadPriceTomorrow = nextPrice(BUILDING_INDUSTRY, loadPriceToday, buildingShortPercent, worldJoblessPercent, minWageToday);

  // Media companies (see mediaSimulation.ts): anyone whose name is too bad to
  // be hired, and who has the price, may pay the cheapest-looking company in
  // their county to clean it up, while it has hands free. Then each company
  // pays its rent, wages and sales tax, sets tomorrow's price by how busy it
  // was, and takes on or lets go someone.
  const mediaIds = Object.keys(world.markets)
    .sort()
    .filter((id) => world.markets[id].kind === 'media');
  if (mediaIds.length > 0) {
    const mediaIn = new Map<string, string[]>();
    for (const id of mediaIds) {
      const county = countyOf(townOfBuilding(world.markets[id].buildingId));
      mediaIn.set(county, [...(mediaIn.get(county) ?? []), id]);
    }
    const free: Record<string, number> = Object.fromEntries(mediaIds.map((id) => [id, campaignsToday(world.markets[id])]));
    const cleanedFor: Record<string, string[]> = {};
    const takingsFor: Record<string, number> = {};
    const turnedAway: Record<string, number> = {};
    const handled = new Set<string>();
    const openIn = (county: string) => (mediaIn.get(county) ?? []).filter((m) => !world.markets[m].wrecked);
    // A gang's members with bad names may buy one group campaign together, each paying the group price (the bigger the group, the less each pays).
    for (const gang of Object.values(world.gangs).sort((a, b) => a.id.localeCompare(b.id))) {
      const wanting = gang.memberIds.filter((id) => people[id] && people[id].jailedUntil === null && !isPlayer(id) && wantsCleaning(people[id]));
      if (wanting.length < MEDIA_RULES.groupMinimum) continue;
      const county = countyOf(people[wanting[0]].townId);
      const members = wanting.filter((id) => countyOf(people[id].townId) === county);
      const open = openIn(county);
      if (members.length < MEDIA_RULES.groupMinimum || open.length === 0) continue;
      const companyId = pickWeighted(open.map((m) => ({ item: m, weight: luxuryAppeal(world.markets[m].price) })), roll)!;
      const price = groupPriceFor(world.markets[companyId].price, members.length);
      if (roll() * 100 >= MEDIA_RULES.buyChancePercent) continue;
      const payers = members.filter((id) => {
        if (people[id].bank < price) withdrawFor(id, price - people[id].bank);
        return people[id].bank >= price;
      });
      if (payers.length < MEDIA_RULES.groupMinimum) continue;
      if (free[companyId] < payers.length) {
        turnedAway[companyId] = (turnedAway[companyId] ?? 0) + payers.length;
        continue;
      }
      for (const id of payers) {
        people[id] = groupCleaned({ ...people[id], bank: people[id].bank - price });
        handled.add(id);
      }
      free[companyId] -= payers.length;
      cleanedFor[companyId] = [...(cleanedFor[companyId] ?? []), ...payers];
      takingsFor[companyId] = (takingsFor[companyId] ?? 0) + price * payers.length;
    }
    for (const id of Object.keys(people).sort()) {
      if (handled.has(id) || people[id].jailedUntil !== null || isPlayer(id) || !wantsCleaning(people[id])) continue;
      const open = openIn(countyOf(people[id].townId));
      if (open.length === 0) continue;
      const companyId = pickWeighted(open.map((m) => ({ item: m, weight: luxuryAppeal(world.markets[m].price) })), roll)!;
      const price = world.markets[companyId].price;
      if (people[id].bank + inTheBank(id) < price || roll() * 100 >= MEDIA_RULES.buyChancePercent) continue;
      if (free[companyId] <= 0) {
        turnedAway[companyId] = (turnedAway[companyId] ?? 0) + 1;
        continue;
      }
      if (people[id].bank < price) withdrawFor(id, price - people[id].bank);
      if (people[id].bank < price) continue;
      people[id] = cleaned({ ...people[id], bank: people[id].bank - price });
      free[companyId]--;
      cleanedFor[companyId] = [...(cleanedFor[companyId] ?? []), id];
      takingsFor[companyId] = (takingsFor[companyId] ?? 0) + price;
    }
    for (const id of mediaIds) {
      const company = world.markets[id];
      const buyers = cleanedFor[id] ?? [];
      const sold = buyers.length;
      if (sold > 0) events.push({ type: 'media-sales', day: world.day, marketId: id, ownerId: company.ownerId, price: company.price, buyerIds: buyers });
      const takings = takingsFor[id] ?? 0;
      const wages = wageBill(company);
      const salesTax = salesTaxOn(takings, world.councils[townOfBuilding(company.buildingId)]);
      let firm: FoodMarketState = { ...company, cash: company.cash + takings - company.rent - wages - salesTax, regulars: sold };
      payRent(firm.buildingId, firm.rent);
      payCouncil(townOfBuilding(firm.buildingId), salesTax);
      payWorkers(firm);
      firm = repairIfWrecked(firm);
      const price = nextMediaPrice(company.price, mediaPrice(company.basePrice), { sold, turnedAway: turnedAway[id] ?? 0 });
      firm = { ...firm, price: firm.setPrice ?? price };
      // The day's profit: the campaigns, less rent, wages and sales tax (it buys nothing in).
      const profit = takings - company.rent - wages - salesTax;
      settleAndStaff(firm, profit, { short: (turnedAway[id] ?? 0) > 0, idle: Math.max(0, campaignsToday(company) - sold) });
    }
  }

  // Vets (see vetSimulation.ts): anyone with a hurt creature takes it to a
  // vet in their own town, if there's one open, and pays the fee to have
  // every creature they have healed. Each vet pays its rent and staff and
  // takes on or lets go a hand by how busy it was. Creatures nobody took to
  // a vet heal a little on their own (the player's too).
  const vetIds = Object.keys(world.markets)
    .sort()
    .filter((id) => world.markets[id].kind === 'vet');
  const vetIn = new Map<string, string>();
  for (const id of vetIds) {
    const town = townOfBuilding(world.markets[id].buildingId);
    if (!world.markets[id].wrecked && !vetIn.has(town)) vetIn.set(town, id);
  }
  // Free healthcare (the council's policy, see platforms.ts): while its treasury can pay the subsidy, a town's vet is paid it
  // by the council each day and sees patients for nothing. When the treasury can't pay, the subsidy stops and fees come back.
  const subsidisedTowns = new Set<string>();
  for (const town of [...vetIn.keys()].sort()) {
    const c = council(town);
    if (!policiesOf(c).freeHealthcare || c.treasury < COUNCIL_RULES.vetSubsidyPerDay) continue;
    councils[town] = { ...c, treasury: c.treasury - COUNCIL_RULES.vetSubsidyPerDay };
    subsidisedTowns.add(town);
  }
  const patients: Record<string, number> = {};
  for (const id of Object.keys(people).sort()) {
    const person = people[id];
    if (!person.creatures || person.creatures.length === 0) continue;
    const vetId = isPlayer(id) ? undefined : vetIn.get(person.townId);
    if (vetId && needsVet(person) && subsidisedTowns.has(person.townId)) {
      people[id] = { ...people[id], creatures: healedAll(person.creatures) };
      patients[vetId] = (patients[vetId] ?? 0) + 1;
      continue;
    }
    if (vetId && needsVet(person)) {
      if (person.bank < VET_RULES.fee) withdrawFor(id, VET_RULES.fee - Math.max(0, person.bank));
      if (people[id].bank >= VET_RULES.fee) {
        people[id] = { ...people[id], bank: people[id].bank - VET_RULES.fee, creatures: healedAll(person.creatures) };
        patients[vetId] = (patients[vetId] ?? 0) + 1;
        continue;
      }
    }
    if (needsVet(person)) people[id] = { ...people[id], creatures: person.creatures.map(rested) };
  }
  for (const id of vetIds) {
    const vet = world.markets[id];
    const seen = patients[id] ?? 0;
    const takings = subsidisedTowns.has(townOfBuilding(vet.buildingId)) ? COUNCIL_RULES.vetSubsidyPerDay : seen * VET_RULES.fee;
    const wages = wageBill(vet);
    let practice: FoodMarketState = { ...vet, cash: vet.cash + takings - vet.rent - wages, regulars: seen, price: VET_RULES.fee };
    payRent(practice.buildingId, practice.rent);
    payWorkers(practice);
    practice = repairIfWrecked(practice);
    // The day's profit: the fees, less rent and wages (it buys nothing in).
    const profit = takings - vet.rent - wages;
    settleAndStaff(practice, profit, { short: seen > vetHands(vet), idle: Math.max(0, vetHands(vet) - seen) });
  }

  // Catchers (see catcherSimulation.ts): each goes out up to twice, buying a
  // creature food at their town's creature store for each trip (or making
  // do with scraps), then sells what they caught to their town's creature store,
  // which pays from its till and then its owner's pocket. What doesn't sell
  // they keep, and with their hands full they stay home. A catcher who is
  // nearly broke may give it up.
  // The open creature stores in each town (by id), looked up once.
  const openHere = new Map<string, string[]>();
  for (const id of Object.keys(world.markets).sort()) {
    const m = world.markets[id];
    if (m.kind !== 'creatureStore' || m.wrecked) continue;
    const key = townOfBuilding(m.buildingId);
    openHere.set(key, [...(openHere.get(key) ?? []), id]);
  }
  const storeOf = (personId: string, townId: string): string | null => storeFor(personId, openHere.get(townId) ?? []);
  /** Open creature stores in a town and its nearest few, nearest first. */
  const storesWithin = (townId: string): string[] =>
    [townId, ...nearestTowns(townId, world.towns).slice(0, CATCHER_RULES.nearbyTowns)].flatMap((t) => openHere.get(t) ?? []);
  const foodTakings: Record<string, number> = {};
  const foodCustomers: Record<string, number> = {};
  const paidFromTill: Record<string, number> = {};
  const sellers: Record<string, number> = {};
  // The creatures in each store, as the day goes on. What an NPC has had on display too long goes home with them.
  const creatureStock: Record<string, CreatureStock> = {};
  for (const id of Object.keys(world.markets).sort()) {
    const store = world.markets[id];
    if (store.kind !== 'creatureStore') continue;
    const stays = (store.consigned ?? []).filter((c) => isPlayer(c.sellerId) || world.day - c.since < CREATURE_STORE_RULES.displayDays);
    for (const c of store.consigned ?? []) {
      if (stays.includes(c)) continue;
      const home = people[c.sellerId] ? c.sellerId : store.ownerId;
      people[home] = { ...people[home], creatures: [...(people[home].creatures ?? []), c.creature] };
    }
    creatureStock[id] = { pens: store.pens ?? [], consigned: stays.length > 0 ? stays : undefined };
  }
  /**
   * An NPC offers a creature to the stores in reach, nearest first. Returns what they're paid now (0 if it's on display until
   * somebody buys it), or null if no store takes it. The coins come out of the store here; the caller adds them to the seller.
   */
  const offerCreature = (sellerId: string, creature: Creature, reach: readonly string[]): number | null => {
    if (isLegendary(creature.speciesId)) return null;
    const outright = boughtOutright(creature);
    const price = storeOffer(creature);
    const till = (b: string) => Math.max(0, world.markets[b].cash - (paidFromTill[b] ?? 0));
    const storeId = reach.find((b) => world.markets[b].ownerId !== sellerId && (outright ? penRoom(creatureStock[b]) && till(b) + Math.max(0, people[world.markets[b].ownerId].bank) >= price : displayRoom(creatureStock[b])));
    if (!storeId) return null;
    sellers[storeId] = (sellers[storeId] ?? 0) + 1;
    if (!outright) {
      creatureStock[storeId] = withConsigned(creatureStock[storeId], { creature, sellerId, since: world.day });
      return 0;
    }
    const { ownerId } = world.markets[storeId];
    const fromTill = Math.min(till(storeId), price);
    paidFromTill[storeId] = (paidFromTill[storeId] ?? 0) + fromTill;
    people[ownerId] = { ...people[ownerId], bank: people[ownerId].bank - (price - fromTill) };
    creatureStock[storeId] = withPenned(creatureStock[storeId], creature);
    return price;
  };
  /** Pays whoever had a creature on display, and tells the news. Returns what the store keeps. */
  const shareSale = (sale: ForSale, storeId: string, buyerId: string): number => {
    if (sale.sellerId === undefined) return sale.price;
    const seller = people[sale.sellerId];
    const gets = seller ? splitSale(sale).seller : 0;
    if (seller) people[sale.sellerId] = { ...seller, bank: seller.bank + gets };
    events.push({ type: 'creature-sold', day: world.day, marketId: storeId, ownerId: sale.sellerId, buyerId, speciesId: sale.creature.speciesId, level: sale.creature.level, price: sale.price, gets });
    return sale.price - gets;
  };
  // Owners' shopping (2026-12-08; by their ratings since 2026-12-31, see ownerShopping.ts): food, and medicine and revives for
  // the creatures that need them, from their town's creature store. No money is made or lost.
  for (const id of Object.keys(people).sort()) {
    const owner = people[id];
    if (isPlayer(id) || isJailed(owner)) continue;
    const carried = owner.creatures ?? [];
    const boarded = owner.kennel?.creatures ?? [];
    const storeId = carried.length + boarded.length > 0 ? storeOf(id, owner.townId) : null;
    if (!storeId) continue;
    const { creatures, paid } = shopForCreatures([...carried, ...boarded], owner.traits, owner.bank, creatureRoll, owner.bank + inTheBank(id));
    if (paid <= 0) continue;
    people[id] = {
      ...owner,
      bank: owner.bank - paid,
      ...(owner.creatures ? { creatures: creatures.slice(0, carried.length) } : {}),
      ...(owner.kennel ? { kennel: { ...owner.kennel, creatures: creatures.slice(carried.length) } } : {}),
    };
    foodTakings[storeId] = (foodTakings[storeId] ?? 0) + paid;
    foodCustomers[storeId] = (foodCustomers[storeId] ?? 0) + 1;
  }

  for (const id of Object.keys(people).sort()) {
    const person = people[id];
    if (person.role !== 'catcher' || isPlayer(id) || isJailed(person)) continue;
    const storeId = storeOf(id, person.townId);
    let bank = person.bank;
    let kept: Creature[] = [...(person.creatures ?? [])];
    for (let trip = 0; trip < CATCHER_RULES.tripsPerDay && kept.length < CATCHER_RULES.maxKept; trip++) {
      const price = ITEMS[foodForTrip(creatureRoll)].price;
      const withFood = storeId !== null && bank >= price;
      if (withFood && storeId) {
        bank -= price;
        foodTakings[storeId] = (foodTakings[storeId] ?? 0) + price;
        if (trip === 0) foodCustomers[storeId] = (foodCustomers[storeId] ?? 0) + 1;
      }
      if (catchesSomething(withFood, creatureRoll)) kept.push(caughtCreature(creatureRoll));
    }
    // Each creature to the nearest store that will take it: their own town's, then the nearest few towns'.
    const reach = storesWithin(person.townId);
    const unsold: Creature[] = [];
    for (const creature of kept) {
      const paid = offerCreature(id, creature, reach);
      if (paid === null) unsold.push(creature);
      else bank += paid;
    }
    kept = unsold;
    // (They took it up nearly broke, so only being unable to buy even one food, or full hands with nowhere to sell, makes them think again.)
    const stuck = kept.length >= CATCHER_RULES.maxKept;
    const givesUp =
      bank < CATCHER_RULES.giveUpBelowCoins
        ? creatureRoll() * 100 < CATCHER_RULES.giveUpChancePercent
        : stuck && creatureRoll() * 100 < CATCHER_RULES.stuckGiveUpChancePercent;
    people[id] = { ...people[id], bank, creatures: kept, ...(givesUp ? { role: 'unemployed' as const } : {}) };
    if (givesUp) events.push({ type: 'catcher', day: world.day, marketId: null, ownerId: id, townId: person.townId, change: 'gave-up' });
  }

  // Creatures (see petSimulation.ts and kennelSimulation.ts): now and then
  // someone's creature gets hurt in a scuffle; anyone with spare savings and
  // fewer creatures than they want (the rich want more) may buy the strongest
  // they can comfortably afford at a creature store in their town or the nearest few, and someone nearly broke may sell their best (gang members are
  // keener). NPCs carry their strongest 6 and board the rest at the cheapest
  // kennel in reach; everyone, the player too, pays the day's board, and what
  // they can't pay for is turned out. The player arranges their own.
  /** A town and its nearest few, nearest first, for finding a kennel. */
  const reachMemo = new Map<string, string[]>();
  const reachOf = (townId: string): string[] => {
    if (!reachMemo.has(townId)) reachMemo.set(townId, [townId, ...nearestTowns(townId, world.towns).slice(0, KENNEL_RULES.nearbyTowns)]);
    return reachMemo.get(townId)!;
  };
  /** The kennel someone's boarders go to: where they are if it's still open, else the cheapest in reach (anywhere, for the player). */
  const kennelFor = (id: string, inMarkets: Readonly<Record<string, FoodMarketState>>, kennelIds: readonly string[]): string | null => {
    const person = people[id];
    if (kennelOpen(inMarkets, person.kennel?.at)) return person.kennel!.at;
    if (kennelIds.length === 0) return null;
    const near = cheapestKennel(inMarkets, kennelIds, reachOf(person.townId), townOfBuilding);
    return near ?? (isPlayer(id) ? cheapestKennel(inMarkets, kennelIds, [person.townId, ...nearestTowns(person.townId, world.towns)], townOfBuilding) : null);
  };
  const kennelsToday = openKennels(world.markets);
  const kennelTakings: Record<string, number> = {};
  const boarders: Record<string, number> = {};
  // Training companies (see trainingSimulation.ts): what each took today, and how many creatures it taught.
  const trainersToday = openTrainers(world.markets);
  const trainingTakings: Record<string, number> = {};
  const creaturesTaught: Record<string, number> = {};
  const petTakings: Record<string, number> = {};
  const petMargin: Record<string, number> = {};
  const petBuyers: Record<string, number> = {};
  for (const id of Object.keys(people).sort()) {
    const person = people[id];
    let carried = [...(person.creatures ?? [])];
    let boarded = [...(person.kennel?.creatures ?? [])];
    if (!isPlayer(id)) {
      // A scuffle in the street.
      if (carried.length > 0 && creatureRoll() * 100 < CREATURE_OWNER_RULES.scuffleChancePercent) carried = [scuffled(carried[0], creatureRoll), ...carried.slice(1)];
      // Buying one more, if they want more than they have.
      if (person.role !== 'catcher' && !isJailed(person)) {
        const savings = person.bank + inTheBank(id);
        const near = kennelFor(id, world.markets, kennelsToday);
        if (carried.length + boarded.length < creaturesWanted(savings, near ? world.markets[near].price : null, person.traits.ambition)) {
          // The strongest in any store within reach, the nearest if two are alike.
          const found = storesWithin(person.townId)
            .filter((b) => world.markets[b].ownerId !== id)
            .flatMap((storeId) => {
              const pick = guardFor(creatureStock[storeId], savings, id);
              return pick ? [{ storeId, pick }] : [];
            })
            .reduce<{ storeId: string; pick: ForSale } | null>((best, f) => (!best || strength(f.pick.creature) > strength(best.pick.creature) ? f : best), null);
          const keenness = CREATURE_OWNER_RULES.keenness * (person.role === 'gang-member' ? CREATURE_OWNER_RULES.gangKeenness : 1);
          if (found && creatureRoll() < buyLuxuryChance(savings, found.pick.price, person.traits) * keenness) {
            const { storeId, pick } = found;
            if (people[id].bank < pick.price) withdrawFor(id, pick.price - people[id].bank);
            if (people[id].bank >= pick.price) {
              people[id] = { ...people[id], bank: people[id].bank - pick.price };
              carried = [...carried, pick.creature];
              const kept = shareSale(pick, storeId, id);
              creatureStock[storeId] = withoutCreature(creatureStock[storeId], pick.index);
              petTakings[storeId] = (petTakings[storeId] ?? 0) + kept;
              petMargin[storeId] = (petMargin[storeId] ?? 0) + (pick.sellerId === undefined ? kept - storeOffer(pick.creature) : kept);
              petBuyers[storeId] = (petBuyers[storeId] ?? 0) + 1;
            }
          }
        } else if (savings < CREATURE_OWNER_RULES.sellBelowSavings && person.role !== 'gang-member') {
          // Nearly broke: their best creature may be worth more than they are.
          const best = [...carried, ...boarded].filter((c) => c.level >= CREATURE_OWNER_RULES.sellFromLevel).sort((a, b) => b.level - a.level)[0];
          if (best && creatureRoll() * 100 < CREATURE_OWNER_RULES.sellChancePercent) {
            const paid = offerCreature(id, best, storesWithin(person.townId));
            if (paid !== null) {
              people[id] = { ...people[id], bank: people[id].bank + paid };
              carried = carried.filter((c) => c !== best);
              boarded = boarded.filter((c) => c !== best);
            }
          }
        }
      }
      // Their strongest 6 carried, the rest to board.
      ({ carried, boarded } = arranged([...carried, ...boarded]));
      // Every creature learns a little by itself; on another day, an owner who can afford it sends their strongest to training.
      const learning = learningDay(id, world.day);
      if (learning === 'free') {
        carried = carried.map((c) => learned(c, TRAINING_RULES.freeExperience));
        boarded = boarded.map((c) => learned(c, TRAINING_RULES.freeExperience));
      } else if (learning === 'session' && carried.length > 0 && !isJailed(person)) {
        const trainerId = cheapestKennel(world.markets, trainersToday, reachOf(person.townId), townOfBuilding);
        if (trainerId) {
          const fee = world.markets[trainerId].price;
          const session = trained(carried, trainingAfforded(people[id].bank + inTheBank(id), fee));
          const bill = session.went * fee;
          if (people[id].bank < bill) withdrawFor(id, bill - people[id].bank);
          if (session.went > 0 && people[id].bank >= bill) {
            people[id] = { ...people[id], bank: people[id].bank - bill };
            carried = session.carried;
            trainingTakings[trainerId] = (trainingTakings[trainerId] ?? 0) + bill;
            creaturesTaught[trainerId] = (creaturesTaught[trainerId] ?? 0) + session.went;
          }
        }
      }
    }
    const { kennel: _was, ...without } = people[id];
    if (boarded.length === 0) {
      people[id] = { ...without, creatures: carried };
      continue;
    }
    const at = kennelFor(id, world.markets, kennelsToday);
    if (!at) {
      // No kennel in reach: an NPC lets the rest go; the player's are held, free, until one opens.
      if (isPlayer(id)) people[id] = { ...without, creatures: carried, kennel: { at: null, creatures: boarded } };
      else {
        people[id] = { ...without, creatures: carried };
        events.push({ type: 'kennel', day: world.day, marketId: null, ownerId: id, turnedOut: boarded.map((c) => c.speciesId) });
      }
      continue;
    }
    // The day's board, from their pocket then the bank; what they can't pay for is turned out.
    const fee = world.markets[at].price;
    // A Legendary (only the player can have one) boards free, whatever they can pay: no kennel dares send it a bill, or turn it out.
    const legends = boarded.filter((c) => isLegendary(c.speciesId));
    const board = affordableBoard(boarded.filter((c) => !isLegendary(c.speciesId)), fee, people[id].bank + inTheBank(id));
    const bill = board.kept.length * fee;
    const staying = [...legends, ...board.kept];
    if (people[id].bank < bill) withdrawFor(id, bill - people[id].bank);
    people[id] = { ...without, bank: people[id].bank - bill, creatures: carried, ...(staying.length > 0 ? { kennel: { at, creatures: staying } } : {}) };
    kennelTakings[at] = (kennelTakings[at] ?? 0) + bill;
    boarders[at] = (boarders[at] ?? 0) + board.kept.length;
    if (board.turnedOut.length > 0) events.push({ type: 'kennel', day: world.day, marketId: at, ownerId: id, turnedOut: board.turnedOut.map((c) => c.speciesId) });
  }

  // Fight nights (see pitSimulation.ts). Each pit's card for its next night is
  // made today: who will fight whom, with no money changing hands yet. On the
  // night, the card's bouts are fought: the fees are paid, locals with spare
  // savings pay to watch and bet, the player's bets on the card join the pools,
  // and the fights are real. Winners take both fees, the pit takes the
  // admissions and its cut of the pools, and backers of each winner share the rest.
  const pitTakings: Record<string, number> = {};
  const pitCrowds: Record<string, number> = {};
  const nextCards: Record<string, PitCard> = {};
  const bookedTomorrow = new Set<string>();
  {
    let byTown: Map<string, string[]> | null = null;
    const peopleIn = (townId: string): string[] => {
      if (!byTown) {
        byTown = new Map();
        for (const id of Object.keys(people).sort()) {
          if (isPlayer(id) || isJailed(people[id])) continue;
          byTown.set(people[id].townId, [...(byTown.get(people[id].townId) ?? []), id]);
        }
      }
      return byTown.get(townId) ?? [];
    };
    /** Where a fighter on a rung draws from: their town and its nearest towns (see LADDER_RULES). */
    const reachMemoLadder = new Map<string, Set<string>>();
    const fighterReach = (townId: string, rung: number): Set<string> => {
      const key = `${townId}|${rung}`;
      if (!reachMemoLadder.has(key)) {
        reachMemoLadder.set(key, new Set([townId, ...nearestTowns(townId, world.towns).slice(0, ladderReach(rung))]));
      }
      return reachMemoLadder.get(key)!;
    };
    /**
     * The people who may fight at a pit tonight: anyone whose rung reaches its
     * town. The Colosseum takes only the top rung, unless there are too few
     * of them, then anyone in the county (by level, as the card pairs them).
     */
    const fightersAt = (pitId: string): string[] => {
      const pit = world.markets[pitId];
      const town = townOfBuilding(pit.buildingId);
      const eligible = (id: string) => !isPlayer(id) && !isJailed(people[id]);
      const rungOf = (id: string) => people[id].pitRung ?? 0;
      const everyone = Object.keys(people).sort().filter(eligible);
      if (buildingById(pit.buildingId).kind === 'arena') {
        const top = everyone.filter((id) => rungOf(id) === LADDER_RULES.topRung);
        return top.length >= LADDER_RULES.colosseumMinimum ? top : everyone;
      }
      return everyone.filter((id) => fighterReach(people[id].townId, rungOf(id)).has(town));
    };
    /** Draws `amount` into someone's pocket and takes it; false if they can't. */
    const pay = (id: string, amount: number): boolean => {
      if (people[id].bank < amount) withdrawFor(id, amount - people[id].bank);
      if (people[id].bank < amount) return false;
      people[id] = { ...people[id], bank: people[id].bank - amount };
      return true;
    };
    /** A night's card: the owners who'll enter, paired by strength. No money moves. */
    const drawCard = (pitId: string, night: number, booked: Set<string>): PitCard => {
      // Who enters: owners of a creature on its feet who can afford it, the bolder more readily. Nobody is booked at two pits on one night.
      const entrants: Entrant[] = [];
      for (const id of fightersAt(pitId)) {
        if (booked.has(id)) continue;
        const person = people[id];
        const standing = (person.creatures ?? []).map((creature, index) => ({ creature, index })).filter((c) => c.creature.health > 0);
        if (standing.length === 0) continue;
        if (person.bank + inTheBank(id) < PIT_RULES.entryFee * PIT_RULES.entrySavingsTimes) continue;
        if (creatureRoll() * 100 >= PIT_RULES.enterChancePercent) continue;
        const best = standing.reduce((x, y) => (y.creature.level * 1000 + y.creature.health > x.creature.level * 1000 + x.creature.health ? y : x));
        // The strongest leads; the whole team fights (2026-12-22), and is paired by its strength.
        entrants.push({ personId: id, index: best.index, creature: best.creature, power: teamStrength(person.creatures ?? []) });
        booked.add(id);
      }
      return { night, bouts: pairBouts(entrants).map(([a, b]) => ({ a: fighterOf(a), b: fighterOf(b) })), bets: [] };
    };
    /** Tonight's fights, on the card made for it (or made now, for a pit with no card). */
    const fightNight = (pitId: string): void => {
      const pit = world.markets[pitId];
      const card = pit.card?.night === world.day ? pit.card : drawCard(pitId, world.day, new Set());
      const locals = reachOf(townOfBuilding(pit.buildingId))
        .slice(0, 1 + PIT_RULES.nearbyTowns)
        .flatMap(peopleIn);
      // The bouts still on: both fighters are where the card has them (or like it), and both pay the entry fee.
      const live: { source: number; pair: [Entrant, Entrant] }[] = [];
      // Entry fees (2026-12-08): both fighters pay into the pit's till, and the winner's prize is paid out of it.
      let entryTakings = 0;
      card.bouts.forEach((bout, source) => {
        const find = (f: CardFighter): Entrant | null => {
          const index = findFighter(people[f.personId]?.creatures, f);
          return index < 0 ? null : { personId: f.personId, index, creature: people[f.personId].creatures![index] };
        };
        const a = find(bout.a);
        const b = find(bout.b);
        if (!a || !b || !pay(a.personId, PIT_RULES.entryFee)) return;
        if (!pay(b.personId, PIT_RULES.entryFee)) {
          people[a.personId] = { ...people[a.personId], bank: people[a.personId].bank + PIT_RULES.entryFee };
          return;
        }
        entryTakings += 2 * PIT_RULES.entryFee;
        live.push({ source, pair: [a, b] });
      });
      const liveAt = new Map(live.map((l, i) => [l.source, i]));
      const bouts = live.map((l) => l.pair);
      // Each fighter's team (2026-12-22): their lead, then their other creatures on their feet.
      const teamsOf = (e: Entrant) => boutTeam(people[e.personId].creatures, e.index);
      const teams = bouts.map(([a, b]) => [teamsOf(a), teamsOf(b)] as const);
      const creaturesAt = (id: string, indexes: readonly number[]) => indexes.map((i) => people[id].creatures![i]);
      // The player's bets on the card: taken like anyone's, on a bout that runs (and only if they can still pay).
      const bets: Bet[][] = bouts.map(() => []);
      let staked = 0;
      let won = 0;
      for (const bet of card.bets) {
        const at = liveAt.get(bet.bout);
        if (at === undefined || !pay(PLAYER_ID, bet.amount)) continue;
        const tax = betTaxOn(bet.amount);
        if (tax > 0) payCouncil(townOfBuilding(pit.buildingId), tax);
        bets[at].push({ personId: PLAYER_ID, side: bet.side, amount: bet.amount - tax });
        staked += bet.amount;
      }
      if (bouts.length === 0) return;
      // The crowd: everyone else with spare savings may come, pay admission, and bet on one bout.
      const fighting = new Set(bouts.flatMap(([a, b]) => [a.personId, b.personId]));
      let crowd = 0;
      let takings = entryTakings;
      // The colosseum seats its crowd in tiers (see arenaTierFor); a pit's crowd is anyone comfortable.
      const colosseum = buildingById(pit.buildingId).kind === 'arena';
      const taken: Record<ArenaTier, number> = { standing: 0, seats: 0, boxes: 0 };
      // A pit's seats are its crowd's limit (the Colosseum's tiers have their own).
      const seats = pitSeats(townOfBuilding(pit.buildingId), TOWNS[townOfBuilding(pit.buildingId)].type);
      for (const id of locals) {
        if (!colosseum && crowd >= seats) break;
        if (fighting.has(id)) continue;
        const savings = people[id].bank + inTheBank(id);
        const tier = colosseum ? arenaTierFor(savings, taken) : null;
        if (colosseum ? tier === null : savings <= LUXURY_RULES.comfortableSavings) continue;
        if (creatureRoll() * 100 >= attendChance(people[id].traits.nerve)) continue;
        const price = tier ? pit.price * ARENA_RULES.multiple[tier] : pit.price;
        if (!pay(id, price)) continue;
        if (tier) taken[tier]++;
        crowd++;
        takings += price;
        // They bet on one bout: a stake by their savings and their recent record (see stakeFor).
        const bout = Math.floor(creatureRoll() * bouts.length);
        const [a, b] = bouts[bout];
        const side = creatureRoll() < teamBackingChance(creaturesAt(a.personId, teams[bout][0]), creaturesAt(b.personId, teams[bout][1])) ? 'a' : 'b';
        const amount = stakeFor(people[id].bank + inTheBank(id), people[id].pitStreak ?? 0);
        if (amount === null || !pay(id, amount)) continue;
        // The betting tax comes out of the stake, to the town's council.
        const tax = betTaxOn(amount);
        if (tax > 0) payCouncil(townOfBuilding(pit.buildingId), tax);
        bets[bout].push({ personId: id, side, amount: amount - tax });
      }
      // The fights, and the money.
      const results: PitBout[] = [];
      let counter = 0;
      bouts.forEach(([a, b], i) => {
        const [teamA, teamB] = teams[i];
        // Some fighters give their lead something from the pit's counter first (the user, 2026-12-31).
        const [inA, inB] = [creaturesAt(a.personId, teamA), creaturesAt(b.personId, teamB)];
        const takes = (id: string, mine: Creature, theirs: Creature): HelpId[] => {
          const help = isPlayer(id) ? null : pitHelpFor(mine, theirs, people[id].traits, people[id].bank + inTheBank(id), creatureRoll);
          if (!help || !pay(id, ITEMS[help].price)) return [];
          counter += ITEMS[help].price;
          return [help];
        };
        const helps = { a: takes(a.personId, inA[0], inB[0]), b: takes(b.personId, inB[0], inA[0]) };
        const result = teamFight(inA, inB, creatureRoll, helps);
        for (const [entrant, indexes, after] of [[a, teamA, result.a], [b, teamB, result.b]] as const) {
          const fought = (entrant === a ? result.winner === 'a' : result.winner === 'b');
          // The lead's record of defeats moves with the bout, as when one creature fought; the rest just come back hurt.
          const byIndex = new Map(indexes.map((index, k) => [index, after[k]]));
          const lead = { ...after[0], defeats: fought ? 0 : (people[entrant.personId].creatures?.[entrant.index]?.defeats ?? 0) + 1 };
          byIndex.set(entrant.index, lead);
          const creatures = (people[entrant.personId].creatures ?? []).map((c, j) => byIndex.get(j) ?? c);
          people[entrant.personId] = { ...people[entrant.personId], creatures };
        }
        const winnerId = result.winner === 'a' ? a.personId : b.personId;
        const prize = Math.min(2 * PIT_RULES.entryFee, Math.max(0, takings));
        takings -= prize;
        people[winnerId] = { ...people[winnerId], bank: people[winnerId].bank + prize };
        const pool = settlePool(bets[i], result.winner, PIT_RULES.cutPercent);
        for (const [id, paid] of Object.entries(pool.payouts)) people[id] = { ...people[id], bank: people[id].bank + paid };
        // Each NPC's record moves with the result (the player picks their own stakes, so theirs isn't kept).
        for (const bet of bets[i]) {
          if (bet.personId === PLAYER_ID) continue;
          people[bet.personId] = { ...people[bet.personId], pitStreak: nextStreak(people[bet.personId].pitStreak ?? 0, bet.side === result.winner) };
        }
        won += pool.payouts[PLAYER_ID] ?? 0;
        takings += pool.house;
        // The fighters' ladder: each fighter's record moves with the bout (the player's own fights aren't on it).
        for (const [id, fought] of [[a.personId, result.winner === 'a'], [b.personId, result.winner === 'b']] as const) {
          if (isPlayer(id)) continue;
          const rec = ladderAfterBout({ rung: people[id].pitRung ?? 0, wins: people[id].pitWins ?? 0, losses: people[id].pitLosses ?? 0 }, fought);
          people[id] = { ...people[id], pitRung: rec.rung, pitWins: rec.wins, pitLosses: rec.losses };
        }
        results.push({ aId: a.personId, a: a.creature, bId: b.personId, b: b.creature, winner: result.winner, pot: bets[i].reduce((n, bet) => n + bet.amount, 0) });
      });
      // Creatures that have lost too many bouts in a row go back to the wild (2026-12-08): their owners let them go.
      for (const id of new Set(bouts.flatMap(([a, b]) => [a.personId, b.personId]))) {
        if (isPlayer(id) || !people[id]?.creatures) continue;
        const kept = people[id].creatures!.filter(staysAfterLosing);
        if (kept.length !== people[id].creatures!.length) people[id] = { ...people[id], creatures: kept };
      }
      pitTakings[pitId] = takings + counter;
      pitCrowds[pitId] = crowd;
      events.push({
        type: 'pit-night',
        day: world.day,
        marketId: pitId,
        ownerId: pit.ownerId,
        crowd,
        bouts: results,
        takings,
        bettors: bets.reduce((n, b) => n + b.length, 0),
        biggestBet: Math.max(0, ...bets.flat().map((b) => b.amount)),
        bettorIds: bets.flat().map((b) => b.personId),
        ...(staked > 0 ? { player: { staked, won } } : {}),
      });
    };
    for (const pitId of Object.keys(world.markets).sort()) {
      const pit = world.markets[pitId];
      if (pit.kind !== 'pit' || pit.wrecked) continue;
      if (isFightNight(pitId, world.day)) fightNight(pitId);
      if (isFightNight(pitId, world.day + 1)) nextCards[pitId] = drawCard(pitId, world.day + 1, bookedTomorrow);
    }
  }

  // (A gang works a town it's based in, or, after a war, one where it has taken turf.)
  const gangsIn = (townId: string) => Object.keys(gangs).filter((g) => worksIn(gangs[g], townId, people, world.markets)).sort();
  // The gangs' joke goods (see jokeGoods.ts): their customers pay up, and the coins go into the kitties.
  const goods = sellJokeGoods(people, gangs, gangsIn, (id) => people[id].bank + inTheBank(id));
  Object.assign(people, goods.people);
  gangs = goods.gangs;
  if (world.day % 7 === 0) {
    for (const gang of Object.values(gangs)) {
      if (gang.goodsSold) events.push({ type: 'joke-goods', day: world.day, marketId: null, ownerId: gang.leaderId ?? null, gangId: gang.id, gangName: gang.name, sold: gang.goodsSold });
    }
  }

  // The black market (see blackMarket.ts): smugglers import goods through the nearest hub and sell them to the gangs, which
  // keep a stash and sell to anyone who wants some. The hubs and their owners are paid here. What a gang doesn't spend on its
  // stash is shared out with the rest of its kitty.
  const turfIn = (gangId: string, townId: string) => Object.keys(gangs[gangId]?.rackets ?? {}).filter((m) => world.markets[m] && townOfBuilding(world.markets[m].buildingId) === townId).length;
  const blackMarket = runBlackMarket({
    people,
    hubs: hubList,
    towns: world.towns,
    savingsOf: (id) => people[id].bank + inTheBank(id),
    roll,
    day: world.day,
    gangs,
    gangsIn,
    turfIn,
    officersIn: (townId) => Object.keys(world.officers).filter((o) => people[o]?.townId === townId).sort(),
  });
  Object.assign(people, blackMarket.people);
  gangs = blackMarket.gangs;
  for (const [townId, fine] of Object.entries(blackMarket.fines)) payCouncil(townId, fine);

  for (const { smugglerId, gangId, ...t } of blackMarket.trouble) {
    events.push({ type: 'smuggling', day: world.day, marketId: null, ownerId: smugglerId, ...t, ...(gangId ? { gangId, gangName: gangs[gangId].name } : {}) });
  }
  for (const [hubId, fee] of Object.entries(blackMarket.hubFees)) hubFees[hubId] = (hubFees[hubId] ?? 0) + fee;
  for (const [hubId, fee] of Object.entries(blackMarket.ownerFees)) {
    const hub = hubList.find((h) => h.id === hubId);
    if (!hub) continue;
    if (hub.ownerId !== null && people[hub.ownerId]) people[hub.ownerId] = { ...people[hub.ownerId], bank: people[hub.ownerId].bank + fee };
    else payCouncil(hub.townId, fee);
  }
  for (const sale of blackMarket.sales) {
    events.push({ type: 'black-market-sales', day: world.day, marketId: null, ownerId: sale.sellerId, gangId: sale.gangId, gangName: gangs[sale.gangId].name, townId: sale.townId, buyerId: sale.buyerId, itemId: sale.itemId, price: sale.price, quantity: sale.quantity });
  }

  // Creature stores (see creatureStoreSimulation.ts), kennels, training companies and pits: what the player bought or sold went
  // straight through the till and pens; everyone else's trade comes in here. Each pays
  // its rent and staff, and takes on or lets go a hand by how busy it was.
  for (const id of Object.keys(world.markets).sort()) {
    const store = world.markets[id];
    if (store.kind !== 'creatureStore' && store.kind !== 'kennel' && store.kind !== 'trainer' && store.kind !== 'pit') continue;
    const wages = wageBill(store);
    const takings = (foodTakings[id] ?? 0) + (petTakings[id] ?? 0) + (kennelTakings[id] ?? 0) + (trainingTakings[id] ?? 0) + (pitTakings[id] ?? 0);
    const customers =
      store.kind === 'creatureStore'
        ? (foodCustomers[id] ?? 0) + (sellers[id] ?? 0) + (petBuyers[id] ?? 0)
        : store.kind === 'kennel'
          ? (boarders[id] ?? 0)
          : store.kind === 'trainer'
            ? (creaturesTaught[id] ?? 0)
            : store.kind === 'pit'
              ? (pitCrowds[id] ?? 0)
              : 0;
    // A kennel's owner, or a training company's, reviews the fee now and then (unless the player has set it).
    const fee = store.kind === 'kennel' && store.setPrice === undefined && world.day % KENNEL_RULES.priceReviewDays === 0 ? reviewedFee(store.price, customers)
      : store.kind === 'trainer' && store.setPrice === undefined && world.day % TRAINING_RULES.priceReviewDays === 0 ? reviewedTrainingFee(store.price, customers) : store.price;
    let shop: FoodMarketState = {
      ...store,
      cash: store.cash + takings - (paidFromTill[id] ?? 0) - store.rent - wages,
      regulars: customers,
      price: fee,
      ...creatureStock[id],
      ...(store.kind === 'pit' ? { card: nextCards[id] } : {}),
    };
    payRent(shop.buildingId, shop.rent);
    payWorkers(shop);
    shop = repairIfWrecked(shop);
    // The day's profit: what it took, counting only a store's margin on the creatures it sold, less rent and wages
    // (creatures bought in are stock, not a loss).
    const hands = store.kind === 'kennel' ? kennelHands(store) : store.kind === 'trainer' ? trainerHands(store) : store.kind === 'pit' ? pitHands(store) : storeHands(store);
    const earned = takings - (petTakings[id] ?? 0) + (petMargin[id] ?? 0);
    // (A pit is only busy one night a week: it judges its staff by fight nights alone.)
    const quietNight = store.kind === 'pit' && pitCrowds[id] === undefined;
    settleAndStaff(shop, earned - store.rent - wages, quietNight ? { short: false, idle: 0 } : { short: customers > hands, idle: Math.max(0, hands - customers) });
  }

  // Silent partners take their share of the day's profit, from the owner (who
  // has just settled up with the business), as far as the owner can pay.
  for (const id of Object.keys(markets).sort()) {
    const market = markets[id];
    const profit = market.profitHistory.at(-1) ?? 0;
    if (!market.partners || profit <= 0) continue;
    for (const partnerId of Object.keys(market.partners).sort()) {
      if (!people[partnerId]) continue;
      const due = Math.floor((profit * market.partners[partnerId]) / 100);
      if (people[market.ownerId].bank < due) withdrawFor(market.ownerId, due - Math.max(0, people[market.ownerId].bank));
      const paid = Math.min(due, Math.max(0, people[market.ownerId].bank));
      if (paid <= 0) continue;
      people[market.ownerId] = { ...people[market.ownerId], bank: people[market.ownerId].bank - paid };
      people[partnerId] = { ...people[partnerId], bank: people[partnerId].bank + paid };
      events.push({ type: 'dividend', day: world.day, marketId: id, ownerId: partnerId, amount: paid });
    }
  }

  let officers: Record<string, OfficerState> = { ...world.officers };

  // Loans for businesses (see BusinessLoan): the borrower pays what's due
  // from their savings (the day's takings have just come in), interest into
  // the bank's till and the rest back into its vault. Too far behind, the
  // bank takes back what the loan bought: a share is cancelled; a business
  // goes to the bank's owner. A borrower who has left or died owes nothing.
  const loans: Record<string, BusinessLoan> = { ...(world.loans ?? {}) };
  for (const id of Object.keys(loans).sort()) {
    const loan = loans[id];
    if (!people[loan.borrowerId] || !banks[loan.lenderId] || (loan.sellerId && (!people[loan.sellerId] || loan.sellerId === loan.borrowerId))) {
      delete loans[id];
      continue;
    }
    // A business still being paid for that's gone ends the plan: if it closed, its seller has lost the rest, so nobody is left
    // paying for a shop that isn't there; if somebody else has it now, the seller is paid as far as the buyer's savings go.
    if (loan.sellerId && markets[loan.marketId]?.ownerId !== loan.borrowerId) {
      const settles = markets[loan.marketId] ? Math.max(0, Math.min(loan.owed, people[loan.borrowerId].bank + inTheBank(loan.borrowerId))) : 0;
      if (people[loan.borrowerId].bank < settles) withdrawFor(loan.borrowerId, settles - Math.max(0, people[loan.borrowerId].bank));
      const paid = Math.max(0, Math.min(settles, people[loan.borrowerId].bank));
      people[loan.borrowerId] = { ...people[loan.borrowerId], bank: people[loan.borrowerId].bank - paid };
      people[loan.sellerId] = { ...people[loan.sellerId], bank: people[loan.sellerId].bank + paid };
      delete loans[id];
      continue;
    }
    const due = dueToday(loan);
    /** An NPC's payments aren't news. */
    const quiet = !isPlayer(loan.borrowerId);
    const base = { type: 'business-loan' as const, day: world.day, marketId: loan.marketId, ownerId: loan.borrowerId, lenderId: loan.lenderId, share: loan.share };
    if (people[loan.borrowerId].bank < due) withdrawFor(loan.borrowerId, due - Math.max(0, people[loan.borrowerId].bank));
    if (people[loan.borrowerId].bank >= due) {
      const split = splitPayment(loan, due);
      people[loan.borrowerId] = { ...people[loan.borrowerId], bank: people[loan.borrowerId].bank - due };
      if (loan.sellerId) people[loan.sellerId] = { ...people[loan.sellerId], bank: people[loan.sellerId].bank + due };
      else {
        banks[loan.lenderId] = { ...banks[loan.lenderId], vault: banks[loan.lenderId].vault + split.principal };
        bankIncome(loan.lenderId, split.interest);
      }
      const left = { ...loan, owed: owedAfter(loan, due), interest: loan.ratePercent === undefined ? loan.interest - split.interest : 0, missed: 0 };
      if (left.owed <= 0) {
        delete loans[id];
        if (!quiet) events.push({ ...base, act: 'repaid', amount: due });
      } else {
        loans[id] = left;
        if (!quiet) events.push({ ...base, act: 'paid', amount: due });
      }
      continue;
    }
    if (loan.missed + 1 < LOAN_RULES.missedPaymentsToLose) {
      loans[id] = { ...loan, missed: loan.missed + 1 };
      if (!quiet) events.push({ ...base, act: 'missed', amount: loan.owed });
      continue;
    }
    // The bank takes it back; what's still owed is written off.
    delete loans[id];
    if (!quiet) events.push({ ...base, act: 'repossessed', amount: loan.owed });
    const market = markets[loan.marketId];
    if (!market) continue;
    if (loan.share) {
      if (market.partners?.[loan.borrowerId]) {
        const { [loan.borrowerId]: _taken, ...others } = market.partners;
        const { partners: _all, ...rest } = market;
        markets[loan.marketId] = Object.keys(others).length > 0 ? { ...rest, partners: others } : rest;
      }
    } else if (market.ownerId === loan.borrowerId) {
      const bankOwner = loan.sellerId ?? markets[loan.lenderId]?.ownerId;
      if (bankOwner && people[bankOwner] && bankOwner !== loan.borrowerId) {
        events.push(...handOverBusiness({ people, markets, gangs, officers, councils }, loan.marketId, bankOwner, 0, world.day));
      }
    }
  }

  // Guards (see guardSimulation.ts), once every business has settled its day.
  // Hurt guards go to the vet in their business's town with the owner paying
  // the fee, or rest. An owner whose business a gang is squeezing buys a guard
  // for it at the creature store in its town as soon as they can afford one; others
  // now and then, by the luxury rule. (The player stations their own creatures, see stolenGuards.ts, which learn from each day on duty.)
  {
    const inTown = (kind: 'creatureStore' | 'vet', town: string) =>
      Object.keys(markets)
        .sort()
        .find((id) => markets[id].kind === kind && !markets[id].wrecked && townOfBuilding(markets[id].buildingId) === town);
    const squeezed = new Set(Object.values(gangs).flatMap((g) => Object.keys(g.rackets)));
    for (const marketId of Object.keys(markets).sort()) {
      const market = markets[marketId];
      const owner = people[market.ownerId];
      if (!owner) continue;
      const town = townOfBuilding(market.buildingId);
      if (isPlayer(market.ownerId)) {
        if (!market.guard) continue;
        if (!isHurt(market.guard)) {
          markets[marketId] = { ...market, guard: gainExperience(market.guard, GUARD_RULES.dutyExperience).creature };
          continue;
        }
      }
      // An NPC's guard learns a little by itself, as any NPC's creature does.
      else if (market.guard && !isHurt(market.guard) && world.day % TRAINING_RULES.daysApart === 0) markets[marketId] = { ...market, guard: learned(market.guard, TRAINING_RULES.freeExperience) };
      if (market.guard && isHurt(market.guard)) {
        const vetId = inTown('vet', town);
        if (vetId && subsidisedTowns.has(town)) {
          markets[marketId] = { ...markets[marketId], guard: { ...market.guard, health: market.guard.level } };
          continue;
        }
        if (vetId && owner.bank < VET_RULES.fee) withdrawFor(market.ownerId, VET_RULES.fee - Math.max(0, owner.bank));
        if (vetId && people[market.ownerId].bank >= VET_RULES.fee) {
          people[market.ownerId] = { ...people[market.ownerId], bank: people[market.ownerId].bank - VET_RULES.fee };
          markets[vetId] = { ...markets[vetId], cash: markets[vetId].cash + VET_RULES.fee };
          markets[marketId] = { ...markets[marketId], guard: { ...market.guard, health: market.guard.level } };
        } else {
          markets[marketId] = { ...markets[marketId], guard: rested(market.guard) };
        }
        continue;
      }
      if (market.guard || market.wrecked) continue;
      const storeId = inTown('creatureStore', town);
      if (!storeId || storeId === marketId) continue;
      const savings = owner.bank + inTheBank(market.ownerId);
      const pick = guardFor(markets[storeId], savings, market.ownerId);
      if (!pick) continue;
      const wants = squeezed.has(marketId)
        ? true
        : creatureRoll() < (buyLuxuryChance(savings, pick.price, owner.traits) * GUARD_RULES.unthreatenedKeennessPercent) / 100;
      if (!wants) continue;
      if (owner.bank < pick.price) withdrawFor(market.ownerId, pick.price - owner.bank);
      if (people[market.ownerId].bank < pick.price) continue;
      people[market.ownerId] = { ...people[market.ownerId], bank: people[market.ownerId].bank - pick.price };
      const kept = shareSale(pick, storeId, market.ownerId);
      markets[storeId] = { ...markets[storeId], ...withoutCreature(markets[storeId], pick.index), cash: markets[storeId].cash + kept };
      markets[marketId] = { ...markets[marketId], guard: pick.creature };
    }
  }

  const stolenNow: StolenGuard[] = [...(world.stolenGuards ?? [])];
  // How many times each owner has been squeezed today (2026-12-10, the user: once a day at most, by anyone). The player's own
  // threats count: an owner the player leaned on today is left alone by the gangs until tomorrow.
  const squeezedToday = new Map<string, number>();
  for (const id of Object.keys(people)) if (people[id].threatenedDay === world.day) squeezedToday.set(id, 1);
  for (const gangId of Object.keys(gangs).sort()) {
    for (const marketId of Object.keys(gangs[gangId].rackets).sort()) {
      const market = markets[marketId];
      if (!market || !isCollectionDue(gangs[gangId].rackets[marketId], market, world.day)) continue;
      // Nothing earned since the last visit, nothing to take (2026-12-10): the gang comes back on its next round.
      const demandNow = demandFor(gangs[gangId].rackets[marketId].incomeSeen, cutOf(gangs[gangId]));
      if (demandNow <= 0) {
        gangs[gangId] = turnAway(gangs[gangId], marketId, world.day);
        continue;
      }
      // An owner already squeezed today: the gang comes back tomorrow (the visit stays due, and the earnings keep counting).
      if ((squeezedToday.get(market.ownerId) ?? 0) >= GANG_RULES.squeezesPerOwnerPerDay) continue;
      // Nobody free to go (all in the cells, say): no collection.
      const collectorIds = chooseCollectors(gangs[gangId], people, roll);
      if (collectorIds.length === 0) continue;
      squeezedToday.set(market.ownerId, (squeezedToday.get(market.ownerId) ?? 0) + 1);
      gangs[gangId] = { ...gangs[gangId], rackets: { ...gangs[gangId].rackets, [marketId]: { ...gangs[gangId].rackets[marketId], demand: demandNow } } };
      // A guard on its feet fights the collectors' strongest beast for the demand (see guardSimulation.ts),
      // and the loser pays (the user, 2026-12-04): the guard wins, and the gang pays the owner the demand
      // from its bank; the gang wins, and it steals the guard and the owner pays the demand, no refusing.
      // Collectors with no beast fit to fight are turned away.
      const guard = market.guard;
      if (guardReady(guard)) {
        const base = { type: 'guard-fight' as const, day: world.day, marketId, ownerId: market.ownerId, gangId, gangName: gangs[gangId].name, guard };
        // (Turned away from the player's place too many times running, they hire something to do it.)
        const players = isPlayer(market.ownerId);
        const hired = players && (market.grudge ?? 0) >= GUARD_RULES.grudgeAfter;
        const beast = hired ? { memberId: collectorIds[0], index: -1, creature: hiredMuscle(guard, creatureRoll) } : gangBeast(collectorIds, people);
        const { grudge: _settled, ...calm } = market;
        const turned: FoodMarketState = players && !hired ? { ...market, grudge: (market.grudge ?? 0) + 1 } : calm;
        if (!beast) {
          gangs[gangId] = turnAway(gangs[gangId], marketId, world.day);
          markets[marketId] = turned;
          events.push({ ...base, winner: 'no-beast' });
          continue;
        }
        const result = fight(guard, beast.creature, creatureRoll);
        const member = people[beast.memberId];
        const herd = (member.creatures ?? []).map((c, i) => (i === beast.index ? result.b : c));
        const demand = gangs[gangId].rackets[marketId].demand;
        if (result.winner === 'a') {
          const paid = Math.min(demand, Math.max(0, gangs[gangId].bank));
          markets[marketId] = { ...turned, guard: result.a };
          people[beast.memberId] = { ...member, creatures: herd };
          people[market.ownerId] = { ...personOf(people, market.ownerId), bank: personOf(people, market.ownerId).bank + paid };
          gangs[gangId] = turnAway({ ...gangs[gangId], bank: gangs[gangId].bank - paid }, marketId, world.day);
          events.push({ ...base, memberId: beast.memberId, beast: beast.creature, winner: 'guard', paid, ...(hired ? { hired } : {}) });
          continue;
        }
        // The member whose beast won takes the guard (that's doing the pack's work); beyond 6, it's boarded tonight.
        // One of the player's is kept apart, so they can win it back (stolenGuards.ts).
        people[beast.memberId] = { ...member, creatures: players ? herd : [...herd, result.a] };
        if (players) stolenNow.push({ creature: result.a, gangId, holderId: beast.memberId, marketId, day: world.day });
        // The owner pays the demand, as far as their savings and the till go.
        if (personOf(people, market.ownerId).bank < demand) withdrawFor(market.ownerId, demand - personOf(people, market.ownerId).bank);
        const ownerBank = personOf(people, market.ownerId).bank;
        const paid = Math.min(demand, Math.max(0, ownerBank) + Math.max(0, market.cash));
        const { guard: _stolen, ...unguarded } = calm;
        const settled = payFromOwner(unguarded, ownerBank, paid);
        markets[marketId] = settled.market;
        people[market.ownerId] = { ...personOf(people, market.ownerId), bank: settled.ownerBank };
        gangs[gangId] = turnAway(creditCollectors({ ...gangs[gangId], bank: gangs[gangId].bank + paid }, [...new Set([...collectorIds, beast.memberId])], world.day), marketId, world.day);
        events.push({ ...base, memberId: beast.memberId, beast: beast.creature, winner: 'gang', paid, ...(hired ? { hired } : {}) });
        continue;
      }
      // Owners pay out of their savings too: they bring enough from the bank to cover the demand and any police fee.
      // The gangs weigh their demands against the owner's savings shared out over every business of theirs being squeezed.
      const squeezedOfOwner = Object.values(gangs).reduce((n, g) => n + Object.keys(g.rackets).filter((r) => markets[r]?.ownerId === market.ownerId).length, 0);
      const ownerSavings = (personOf(people, market.ownerId).bank + inTheBank(market.ownerId)) / Math.max(1, squeezedOfOwner);
      const fee = officers[officerFor(market, officers, people) ?? '']?.beats[marketId]?.fee ?? 0;
      const need = gangs[gangId].rackets[marketId].demand + fee;
      if (personOf(people, market.ownerId).bank < need) withdrawFor(market.ownerId, need - personOf(people, market.ownerId).bank);
      const owner = personOf(people, market.ownerId);
      const officerId = officerFor(market, officers, people);
      const officerPerson = officerId ? personOf(people, officerId) : null;
      const result = runCollection(
        {
          gang: gangs[gangId],
          market: markets[marketId],
          ownerBank: owner.bank,
          ownerSavings,
          officer: officerId ? officers[officerId] : null,
          officerName: officerPerson ? knownAs(officerPerson) : '',
          officerBank: officerPerson?.bank ?? 0,
          officerRuthlessness: officerPerson?.traits.ruthlessness ?? 0,
          collectorIds,
        },
        world.day,
        roll,
      );
      gangs[gangId] = result.gang;
      markets[marketId] = result.market;
      people[market.ownerId] = { ...owner, bank: result.ownerBank };
      if (officerId && officerPerson && result.officer) {
        officers[officerId] = result.officer;
        people[officerId] = { ...officerPerson, bank: result.officerBank };
      }
      events.push(...result.events);
    }
  }

  // An officer who sees a robbery or a wrecking may arrest someone. One nobody saw is never looked into (see witness.ts).
  for (const crime of events.filter((e): e is ProtectionEvent => e.type === 'protection' && e.punishment !== null)) {
    const result = investigate(crime, { people, gangs, officers, markets }, world.day, roll, world.seenToday);
    people = result.people;
    if (!result.event) continue;
    const crimeMarket = markets[crime.marketId];
    payCouncil(crimeMarket ? townOfBuilding(crimeMarket.buildingId) : world.towns[0], result.finePaid);
    events.push(result.event);
  }

  const politicians: Record<string, PoliticianState> = { ...world.politicians };
  // A councillor who has left the county or died holds no office any more.
  for (const id of Object.keys(politicians)) if (!people[id]) delete politicians[id];
  // ...so a council forgets its councillors and mayor once they've gone.
  for (const townId of Object.keys(councils)) {
    const council = councils[townId];
    const councillors = council.councillors?.filter((id) => people[id]);
    const mayorGone = council.mayor != null && !people[council.mayor];
    if (councillors?.length === council.councillors?.length && !mayorGone) continue;
    councils[townId] = { ...council, councillors, mayor: mayorGone ? null : council.mayor };
  }
  // The councillor's bargains (2026-12-08): from today's bad news in their town, and dropping the ones that have run out.
  const bargainsNow = councillorBargains(markets, world.bargains ?? {}, events, world.day, politicians[PLAYER_ID] ? (playerSeats(world)[0] ?? null) : null, politicians);
  events.push(...bargainsNow.events);
  for (const marketId of Object.keys(markets).sort()) {
    const reason = worstNewsToday(events, markets[marketId]);
    // Nothing wrong, or a politician owns it already (or the player, who sells only if they choose to).
    if (!reason || politicians[markets[marketId].ownerId] || isPlayer(markets[marketId].ownerId)) continue;
    for (const politicianId of Object.keys(politicians).sort()) {
      // Enough out of the bank for the most they'd offer (what's left goes back in tonight).
      const most = businessValue(markets[marketId].rent);
      if (people[politicianId] && people[politicianId].bank < most) withdrawFor(politicianId, most - people[politicianId].bank);
      const result = runBuyoutOffer(
        { politician: politicians[politicianId], market: markets[marketId], people, gangs, officers },
        reason,
        world.day,
        roll,
        world.relationships ?? {},
      );
      if (!result) continue;
      politicians[politicianId] = result.politician;
      markets[marketId] = result.market;
      ({ people, gangs, officers } = result);
      events.push(result.event);
      if (result.event.accepted) {
        events.push(...afterPoliticianBuys(markets, people, marketId, result.event.ownerId, politicianId, world.day));
        break; // Sold: nobody else can buy it today.
      }
    }
  }

  // Investors: people with savings to spare look around their county for a
  // going business worth more to them than its owner's asking price, and
  // buy it (see investmentSimulation.ts).
  const risk = marketRisk(Object.values(markets));
  const changedHands = new Set(events.filter((e) => e.type === 'buyout-offer' && e.accepted).map((e) => e.marketId));
  /** Each county's businesses, by id (their owners change as they're bought). */
  const businessesIn = new Map<string, string[]>();
  for (const id of Object.keys(markets)) {
    const county = countyOf(townOfBuilding(markets[id].buildingId));
    businessesIn.set(county, [...(businessesIn.get(county) ?? []), id]);
  }
  // Offers for the player's businesses: yesterday's that have lapsed, or
  // whose business or buyer is gone, are dropped; new ones come from
  // investors who'd pay at least what it's worth to the player, and more
  // than anyone offering already.
  const offers: Record<string, SaleOffer> = {};
  for (const [id, offer] of Object.entries(world.offers ?? {})) {
    if (offer.untilDay > world.day && people[offer.buyerId] && isPlayer(markets[offer.marketId]?.ownerId ?? '')) offers[id] = offer;
  }
  const offerForPlayers = (buyerId: string, savings: number, county: string) => {
    if (!people[PLAYER_ID]) return;
    for (const id of businessesIn.get(county) ?? []) {
      const market = markets[id];
      if (!isPlayer(market.ownerId) || market.wrecked || changedHands.has(id) || market.kind === 'bank') continue;
      // At least what it's worth to the player (without an owner's attachment): a fair price, never a lowball.
      const going = businessWorth(market, businessReturnPercent(people[PLAYER_ID].traits, risk));
      const bid = bidFor(market, people[buyerId], savings, risk, 100, undefined, buyerId, world.relationships ?? {});
      const best = Math.max(0, ...Object.values(offers).filter((o) => o.marketId === id).map((o) => o.price));
      if (going <= 0 || bid < going || bid <= best) continue;
      const untilDay = world.day + OFFER_RULES.goodForDays;
      offers[offerId(buyerId, id)] = { buyerId, marketId: id, price: bid, day: world.day, untilDay };
      events.push({ type: 'sale-offer', day: world.day, marketId: id, ownerId: market.ownerId, buyerId, price: bid, untilDay });
      return;
    }
  };
  /** Everybody, the deepest pockets first: they get the pick of what's for sale, and of the plots (the user, 2026-12-30: "they can outbid people"). */
  const richestFirst = (): string[] => {
    const has = new Map(Object.keys(people).map((id) => [id, people[id].bank + inTheBank(id)]));
    return [...has.keys()].sort((a, b) => has.get(b)! - has.get(a)! || a.localeCompare(b));
  };
  const hasBusiness = new Set(Object.values(markets).map((m) => m.ownerId));
  const payOf = new Map([...Object.values(markets).flatMap((m) => m.workers), ...Object.values(councils).flatMap((c) => c.staff)].map((w) => [w.personId, w.wage]));
  for (const buyerId of richestFirst()) {
    if (isPlayer(buyerId)) continue;
    const chance = lookChance(people[buyerId], people[buyerId].bank + inTheBank(buyerId));
    if (chance <= 0 || roll() >= chance) continue;
    const county = countyOf(people[buyerId].townId);
    // (The player's businesses are theirs to sell, never bought out from under them.)
    // (Nor is a first business while its owner is still paying the bank for it: they'd only be passed around on borrowed money.)
    const near = (businessesIn.get(county) ?? []).filter((id) => !changedHands.has(id) && !isPlayer(markets[id].ownerId) && !loans[loanId(markets[id].ownerId, id)]).map((id) => markets[id]);
    const savings = people[buyerId].bank + inTheBank(buyerId);
    // Somebody with no business can borrow for their first.
    const lenderId = INVEST_RULES.firstLoanDownPercent !== null && !hasBusiness.has(buyerId) && !Object.values(loans).some((l) => l.borrowerId === buyerId) ? bankFor(people[buyerId].townId) : null;
    const deal = bestBuy(buyerId, people[buyerId], savings, near, (m) => people[m.ownerId], risk, world.relationships ?? {});
    // (They buy from people with others to live on, so there's one more owner each time.)
    const spare = lenderId ? near.filter((m) => Object.values(markets).some((o) => o.ownerId === m.ownerId && o.id !== m.id)) : [];
    const first = !deal && lenderId ? bestFirstBusiness(buyerId, savings, payOf.get(buyerId) ?? 0, spare, (m) => people[m.ownerId], risk, world.relationships ?? {}) : null;
    if (first && lenderId) {
      const { marketId, price, loan } = first;
      if (people[buyerId].bank < loan.down) withdrawFor(buyerId, loan.down - people[buyerId].bank);
      if (people[buyerId].bank < loan.down) continue;
      loans[loanId(buyerId, marketId)] = { borrowerId: buyerId, marketId, share: false, lenderId, missed: 0, ...loan.terms, sellerId: markets[marketId].ownerId };
      hasBusiness.add(buyerId);
      changedHands.add(marketId);
      // (The down payment changes hands today; the news gives the whole price.)
      events.push(...handOverBusiness({ people, markets, gangs, officers, councils }, marketId, buyerId, loan.down, world.day).map((e) => (e.type === 'business-bought' ? { ...e, price } : e)));
      continue;
    }
    if (!deal) {
      // Nothing to buy outright, but the player's businesses are theirs to sell: make them an offer, if one's worth it.
      offerForPlayers(buyerId, savings, county);
      continue;
    }
    if (people[buyerId].bank < deal.price) withdrawFor(buyerId, deal.price - people[buyerId].bank);
    if (people[buyerId].bank < deal.price) continue;
    hasBusiness.add(buyerId);
    changedHands.add(deal.marketId);
    events.push(...handOverBusiness({ people, markets, gangs, officers, councils }, deal.marketId, buyerId, deal.price, world.day));
  }


  // Developers (see constructionSimulation.ts): people with savings to
  // spare look over their county's empty plots, and put up the home or
  // storefront worth most to them above what it costs, where one is wanted.
  // (At the end of the day, sites whose developer is gone are given up, and
  // sites with no builder, or whose builder closed, find another.)
  const buildersIn = new Map<string, FoodMarketState[]>();
  for (const m of Object.values(markets)) {
    if (m.kind !== 'builder') continue;
    const county = countyOf(townOfBuilding(m.buildingId));
    buildersIn.set(county, [...(buildersIn.get(county) ?? []), m]);
  }
  const plotKey = (id: string) => {
    const where = readPlotBuildingId(id);
    return where ? `${where.townId}/${where.plotIndex}` : id;
  };
  const plotTaken = new Set([...Object.keys(built), ...Object.keys(sites)].map(plotKey));
  /** What's going up already, by town and use. */
  const upKey = (id: string) => `${townOfBuilding(id)}:${readPlotBuildingId(id)?.use ?? 'floors'}`;
  const goingUp = new Map<string, number>();
  const startedAt = (id: string) => goingUp.set(upKey(id), (goingUp.get(upKey(id)) ?? 0) + 1);
  Object.keys(sites).forEach(startedAt);
  /** How many of a use can go up in a town at once: more in a bigger one. Worked out once a day. */
  const siteLimits = new Map<string, number>();
  const siteLimit = (townId: string, use: PlotBuildingUse): number => {
    const key = `${townId}:${use}`;
    if (!siteLimits.has(key)) siteLimits.set(key, sitesAtOnce(buildingsInWorld(townId, built).filter((b) => b.kind === (use === 'home' ? 'home' : 'storefront')).length));
    return siteLimits.get(key)!;
  };
  /** The rent a new building of this use would bring in a town each day, if one is wanted there (0 if not). Worked out once a day. */
  const wantedRent = new Map<string, number>();
  const rentIfWanted = (townId: string, use: PlotBuildingUse): number => {
    const key = `${townId}:${use}`;
    if ((goingUp.get(key) ?? 0) >= siteLimit(townId, use)) return 0;
    if (!wantedRent.has(key)) wantedRent.set(key, rentWanted(townId, use));
    return wantedRent.get(key)!;
  };
  const shopRents: Record<string, number> = { ...(world.shopRents ?? {}) };
  const shopRentAt = (usual: number, townId: string) => Math.round((usual * (shopRents[townId] ?? 100)) / 100);
  const marketAt = new Map(Object.values(markets).map((m) => [m.buildingId, m.id]));
  const rentWanted = (townId: string, use: PlotBuildingUse): number => {
    const missing = use === 'shop' && missingTills(townId, Object.keys(people).filter((id) => people[id].townId === townId).map((id) => people[id].bank + inTheBank(id) + (fromPay.get(id) ?? 0)), markets, world.prices).length > 0;
    const demand = buildingDemand(townId, use, people, markets, built, rents.get(townId) ?? 100, missing);
    return demand.wanted ? (use === 'shop' ? shopRentAt(demand.rent, townId) : demand.rent) : 0;
  };
  // Shop rents follow how wanted each town's storefronts are (see SHOP_RENT_RULES).
  if (SHOP_RENT_RULES.stepPercent > 0) {
    const { stepPercent, emptyPercent, minPercent, maxPercent } = SHOP_RENT_RULES;
    const taken = new Set(Object.values(markets).map((m) => m.buildingId));
    for (const townId of world.towns) {
      const storefronts = buildingsInWorld(townId, built).filter((b) => b.kind === 'storefront');
      const empty = storefronts.filter((b) => !taken.has(b.id)).length;
      const was = shopRents[townId] ?? 100;
      const aim = empty === 0 && rentWanted(townId, 'shop') > 0 ? maxPercent : empty * 100 > storefronts.length * emptyPercent ? minPercent : 100;
      const now = was < aim ? Math.min(aim, was + stepPercent) : Math.max(aim, was - stepPercent);
      for (const b of storefronts) {
        const id = marketAt.get(b.id);
        const market = id ? markets[id] : undefined;
        // (A landlord who set the rent by hand keeps it.)
        if (!market || market.usualRent !== undefined) continue;
        const usual = storefrontRent(market.basePrice);
        if (market.rent === usual || market.rent === Math.round((usual * was) / 100)) markets[market.id] = { ...market, rent: Math.round((usual * now) / 100) };
      }
      if (now === 100) delete shopRents[townId];
      else shopRents[townId] = now;
    }
  }
  /** A town's storefronts or homes that can rise, the lowest first (none wrecked, none rising already). Worked out once a day. */
  const wreckedAt = new Set(Object.values(markets).filter((m) => m.wrecked).map((m) => m.buildingId));
  const risersIn = new Map<string, WorldBuilding[]>();
  const rising = new Set(Object.keys(sites).flatMap((id) => readFloorsSiteId(id)?.baseId ?? []));
  const lowestRiser = (townId: string, kind: 'storefront' | 'home'): WorldBuilding | undefined => {
    const key = `${townId}:${kind}`;
    if (!risersIn.has(key)) {
      const floors = new Map<string, number>();
      const list = buildingsInWorld(townId, built).filter((b) => b.kind === kind && b.floor === undefined && !wreckedAt.has(b.id));
      for (const b of list) floors.set(b.id, floorsOf(b.id, built));
      risersIn.set(key, list.sort((a, b) => floors.get(a.id)! - floors.get(b.id)! || a.id.localeCompare(b.id)));
    }
    return risersIn.get(key)!.find((b) => !rising.has(b.id));
  };
  /** The land each farm town needs cleared (see landNeeded), worked out once a day. Nothing while the county has an empty building of the kind, or enough lots on the go. */
  const landUses = new Map<string, LandUse | null>();
  const workedAt = new Set(Object.values(markets).map((m) => m.buildingId));
  const landUse = (townId: string): LandUse | null => {
    if (!landUses.has(townId)) {
      const county = countyOf(townId);
      const need = landNeeded(townId, markets);
      const idle = need && world.towns.some((t) => countyOf(t) === county && buildingsInWorld(t, built).some((b) => b.kind === need.use && !workedAt.has(b.id) && (b.kind !== 'mine' || TOWNS[t].industry === TOWNS[townId].industry)));
      landUses.set(townId, idle ? null : need);
    }
    return landUses.get(townId)!;
  };
  const lotsOnTheGo = (county: string) => Object.keys(sites).filter((s) => sites[s].clearing && countyOf(townOfBuilding(s)) === county).length;
  /** Counties with a farm or mine on cleared land too new to tell whether another is needed. */
  const settling = new Set(Object.keys(built).filter((id) => world.day - built[id].day < TREE_RULES.settlingDays && readWoodBuildingId(id)).map((id) => countyOf(townOfBuilding(id))));
  for (const developerId of richestFirst()) {
    if (isPlayer(developerId)) continue;
    const savings = people[developerId].bank + inTheBank(developerId);
    const chance = lookChance(people[developerId], savings);
    if (chance <= 0 || roll() >= chance) continue;
    const county = countyOf(people[developerId].townId);
    const firm = leastBusy(buildersIn.get(county) ?? [], sites, repairs);
    const required = requiredReturnPercent(people[developerId].traits, risk);
    /** What they need in hand for building work at this price: all of it, or their share with a mortgage. */
    const inHand = (work: number) => (LOAN_RULES.buildDownPercent === null || !bankFor(people[developerId].townId) ? work : Math.ceil((work * LOAN_RULES.buildDownPercent) / 100));
    let best: { siteId: string; townId: string; loads: number; perLoad: number; gain: number; land: { price: number; sellerId: string | null }; clearing?: Clearing } | null = null;
    const noLand = { price: 0, sellerId: null };
    // (The air above a building the council owns is paid for to the council: a land price with no seller.)
    for (const townId of world.towns) {
      if (countyOf(townId) !== county) continue;
      const free = plotsIn(townId).findIndex((_, i) => !plotTaken.has(`${townId}/${i}`));
      // Woodland by a farm town, cleared for a farm or a mine where the county could do with one (and has a tree company).
      const need = woodlandIn(townId).length > 0 && !settling.has(county) && lotsOnTheGo(county) < TREE_RULES.lotsAtOnce ? landUse(townId) : null;
      const company = need ? freestTreeCompany(county, markets, sites) : null;
      const lot = need && company ? woodlandIn(townId).findIndex((_, i) => !plotTaken.has(plotKey(woodBuildingId(townId, i, need.use)))) : -1;
      if (need && company && lot >= 0) {
        const trees = WOODLAND_RULES.width * WOODLAND_RULES.height;
        const loads = loadsFor('barn');
        const price = trees * TREE_RULES.pricePerTree + loads * loadPrice;
        const brings = storefrontRent(openingBasePrice(townId)) + Math.floor((Math.max(0, need.profit) * TREE_RULES.profitCountedPercent) / 100);
        const gain = buildingWorth(brings, required) - price;
        if (gain > 0 && savings >= trees * TREE_RULES.pricePerTree + inHand(loads * loadPrice) + BUILD_RULES.keepAfterBuilding && (!best || gain > best.gain)) {
          best = { siteId: woodBuildingId(townId, lot, need.use), townId, loads, perLoad: loadPrice, gain, land: noLand, clearing: { companyId: company.id, trees, cut: 0, pricePerTree: TREE_RULES.pricePerTree } };
        }
      }
      // (With no builder in the county yet, what one would charge there.)
      const perLoad = loadPrice;
      if (free < 0) {
        // No empty plot left: the town grows up, on its lowest storefront building or its lowest home.
        if ((goingUp.get(`${townId}:floors`) ?? 0) >= siteLimit(townId, 'home')) continue;
        for (const kind of ['storefront', 'home'] as const) {
          // What two more floors bring a day: a storefront and two homes, or four homes.
          const perPair = kind === 'home' ? 4 * rentIfWanted(townId, 'home') : rentIfWanted(townId, 'shop') + 2 * rentIfWanted(townId, 'home');
          if (perPair <= 0) continue;
          const base = lowestRiser(townId, kind);
          if (!base) continue;
          const floors = HIGH_RISE_RULES.floorsAtOnce[TOWNS[townId].type];
          const loads = floors * floorLoads(base);
          const ownerId = property[base.id]?.ownerId;
          const air = ownerId === developerId ? 0 : airRightsPrice(loads * perLoad);
          const price = loads * perLoad + air;
          const gain = buildingWorth((perPair * floors) / 2, required) - price;
          if (gain <= 0 || savings < inHand(loads * perLoad) + air + BUILD_RULES.keepAfterBuilding || (best && gain <= best.gain)) continue;
          const top = floorsOf(base.id, built);
          best = { siteId: floorsSiteId(base.id, top + 1, top + floors), townId, loads, perLoad, gain, land: { price: air, sellerId: ownerId && ownerId !== developerId && people[ownerId] ? ownerId : null } };
        }
        continue;
      }
      for (const use of ['home', 'shop'] as const) {
        const rent = rentIfWanted(townId, use);
        if (rent <= 0) continue;
        const template = templateFor(townId, use);
        const loads = loadsFor(template);
        const price = loads * perLoad;
        const gain = buildingWorth(rent, required) - price;
        if (gain <= 0 || savings < inHand(price) + BUILD_RULES.keepAfterBuilding || (best && gain <= best.gain)) continue;
        best = { siteId: plotBuildingId(townId, free, use, template), townId, loads, perLoad, gain, land: noLand };
      }
    }
    if (!best) continue;
    // Air rights above a building the council owns are paid to the council now.
    if (!best.land.sellerId && best.land.price > 0) {
      if (people[developerId].bank < best.land.price) withdrawFor(developerId, best.land.price - Math.max(0, people[developerId].bank));
      if (people[developerId].bank < best.land.price) continue;
      people[developerId] = { ...people[developerId], bank: people[developerId].bank - best.land.price };
      payCouncil(best.townId, best.land.price);
    }
    // The air above someone else's building is paid for now.
    if (best.land.sellerId) {
      if (people[developerId].bank < best.land.price) withdrawFor(developerId, best.land.price - Math.max(0, people[developerId].bank));
      if (people[developerId].bank < best.land.price) continue;
      people[developerId] = { ...people[developerId], bank: people[developerId].bank - best.land.price };
      people[best.land.sellerId] = { ...people[best.land.sellerId], bank: people[best.land.sellerId].bank + best.land.price };
    }
    sites[best.siteId] = { developerId, builderId: firm?.id ?? null, loads: best.loads, laid: 0, pricePerLoad: best.perLoad, startedDay: world.day, ...(best.clearing ? { clearing: best.clearing } : {}) };
    if (best.clearing) {
      // (The next landowner sees what this one is doing: one lot for each need at a time.)
      landUses.clear();
      for (const t of world.towns) if (countyOf(t) === county) landUses.set(t, null);
    }
    plotTaken.add(plotKey(best.siteId));
    startedAt(best.siteId);
    events.push({
      type: 'building-started',
      day: world.day,
      marketId: firm?.id ?? null,
      ownerId: developerId,
      townId: best.townId,
      buildingId: best.siteId,
      price: best.loads * best.perLoad + best.land.price + (best.clearing ? best.clearing.trees * best.clearing.pricePerTree : 0),
      ...(best.clearing ? { clearedById: markets[best.clearing.companyId!].ownerId } : {}),
      ...(firm ? { builderOwnerId: firm.ownerId } : {}),
      ...(best.land.sellerId ? { landSellerId: best.land.sellerId, landPrice: best.land.price } : {}),
    });
  }

  const business = runBusinesses({ people, markets, gangs, officers, councils }, world.day, roll, world.towns, { inTheBank, takeOut }, built, sites, repairs, world.failedLately ?? {}, upkeep, loadPrice, { prices: world.prices, pledged: new Set([...Object.values(loans).map((l) => l.marketId), ...Object.keys(world.campaigns ?? {}), ...Object.keys(bargainsNow.bargains)]) }, property);
  ({ people, gangs, officers } = business);
  for (const id of Object.keys(markets)) delete markets[id];
  Object.assign(markets, business.markets);
  events.push(...business.events);

  // Anyone whose time is up walks out of the cells.
  for (const id of Object.keys(people).sort()) {
    if (!isReleased(people[id], world.day)) continue;
    people[id] = { ...people[id], jailedUntil: null };
    events.push({ type: 'released', day: world.day, marketId: null, ownerId: id, days: JUSTICE_RULES.jailDays });
  }

  // The pack: a member who has stopped providing is killed; a gang where nobody provides falls apart.
  let departedSoFar = world.departed;
  // Members who own a business or a building are worth more to the pack alive: it never counts them as idle.
  const holders = new Set([...Object.values(markets).map((m) => m.ownerId), ...Object.values(property).map((p) => p.ownerId)]);
  const pack = runPack(people, gangs, world.day, holders, markets, world.relationships ?? {});
  ({ people, gangs } = pack);
  events.push(...pack.events);
  for (const { townId, coins } of pack.leftover) payCouncil(townId ?? world.towns[0], coins);
  // A boss killed by the members leaves everything to the next one: businesses, shares, buildings, savings, and any loans on them.
  for (const { id, gangId } of pack.killed) {
    const gang = gangs[gangId];
    const after = buildingFallsOn({ ...world, events: [], people, markets, gangs, officers, councils, property, loans, banks, politicians, departed: departedSoFar }, [id], [gang.leaderId ?? gang.memberIds[0]], gang, true);
    people = { ...after.people };
    gangs = { ...after.gangs };
    officers = { ...after.officers };
    departedSoFar = after.departed;
    replaceAll(markets, after.markets);
    replaceAll(councils, after.councils);
    replaceAll(property, after.property);
    replaceAll(loans, after.loans ?? {});
    replaceAll(banks, after.banks);
    replaceAll(politicians, after.politicians);
    for (const key of Object.keys(offers)) if (offers[key].buyerId === id) delete offers[key];
    events.push(...after.events);
  }

  // Necessity jobs (farm hands, depot hands, drivers, tellers) always have someone, unless the business closes.
  guaranteeNecessityWorkers(markets, people, world.day);
  // A basic income: each council pays a share of its surplus out equally to the people of its town (2026-12-07). Money only moves; none is made.
  for (const town of Object.keys(councils).sort()) {
    const council = councils[town];
    const surplus = Math.max(0, council.treasury - COUNCIL_RULES.reserveCoins);
    const pot = Math.floor((surplus * COUNCIL_RULES.dividendPercent) / 100);
    const residents = Object.keys(people).filter((id) => people[id].townId === town).sort();
    const each = residents.length > 0 ? Math.floor(pot / residents.length) : 0;
    if (each <= 0) continue;
    councils[town] = { ...council, treasury: council.treasury - each * residents.length };
    for (const id of residents) people[id] = { ...people[id], bank: people[id].bank + each };
  }
  // The wealth tax: every 30 days, savings above the threshold pay their share of the rate to their town's council.
  // Cash is taken first, then deposits (as far as the bank's vault has them).
  if (world.day % WEALTH_RULES.everyDays === 0) {
    for (const id of Object.keys(people).sort()) {
      const person = people[id];
      const deposits = Object.values(banks).reduce((n, b) => n + (b.accounts[id] ?? 0), 0);
      const savings = person.bank + deposits;
      const due = wealthTaxDue(savings);
      if (due <= 0) continue;
      const fromCash = Math.min(person.bank, due);
      people[id] = { ...person, bank: person.bank - fromCash };
      let left = due - fromCash;
      for (const bankId of Object.keys(banks).sort()) {
        if (left === 0) break;
        const bank = banks[bankId];
        const held = bank.accounts[id] ?? 0;
        const take = Math.min(held, left, bank.vault);
        if (take <= 0) continue;
        // (An account taken down to nothing is removed, as takeOut does, so no empty account is left behind.)
        const accounts = { ...bank.accounts };
        if (held - take > 0) accounts[id] = held - take;
        else delete accounts[id];
        banks[bankId] = { ...bank, vault: bank.vault - take, accounts };
        left -= take;
      }
      payCouncil(person.townId, due - left);
    }
  }

  // Debts worked off or written off today (see debtsForgiven on WorldState).
  let debtsForgivenToday = 0;
  // Coins printed today: for newborns' wallets (see moneyPrinted on WorldState).
  let moneyPrintedToday = 0;
  // Every 20 days the oldest NPC dies of old age. Their homes go to the council (unowned), their businesses close
  // (the till to the council, a debt covered as far as the council can, the rest written off), and their savings go to the council.
  if (world.day % OLD_AGE_RULES.everyDays === 0) {
    // Bank owners aren't taken (a bank holds its depositors' vault; it has no simple closing).
    const bankOwners = new Set(Object.values(markets).filter((m) => m.kind === 'bank').map((m) => m.ownerId));
    const oldest = oldestNpc(people, bankOwners);
    if (oldest !== null) {
      const dead = people[oldest];
      const town = dead.townId;
      for (const m of Object.values(markets)) {
        if (m.ownerId !== oldest) continue;
        const businessTown = townOfBuilding(m.buildingId);
        if (m.cash >= 0) payCouncil(businessTown, m.cash);
        // (A debt in the red passes to the town's council, as in clinics and shops that close; see councilClinics.)
        else councils[businessTown] = { ...council(businessTown), treasury: council(businessTown).treasury + m.cash };
        delete markets[m.id];
        for (const w of m.workers) if (people[w.personId]) people[w.personId] = { ...people[w.personId], role: 'unemployed' };
        for (const g of Object.keys(gangs)) {
          const { [m.id]: _racket, ...rackets } = gangs[g].rackets;
          gangs[g] = { ...gangs[g], rackets };
        }
        for (const o of Object.keys(officers)) {
          const { [m.id]: _beat, ...beats } = officers[o].beats;
          officers[o] = { ...officers[o], beats };
        }
      }
      for (const [b, p] of Object.entries(property)) if (p.ownerId === oldest) delete property[b];
      // Who they worked for (in someone else's business) lets them go.
      for (const id of Object.keys(markets)) {
        if (!markets[id].workers.some((w) => w.personId === oldest)) continue;
        markets[id] = { ...markets[id], workers: markets[id].workers.filter((w) => w.personId !== oldest) };
      }
      if (dead.bank > 0) payCouncil(town, dead.bank);
      // A debt the dead owned dies with them: written off as bankruptcy (the council pays nothing).
      else if (dead.bank < 0) debtsForgivenToday += -dead.bank;
      for (const g of Object.keys(gangs)) {
        if (!gangs[g].memberIds.includes(oldest)) continue;
        const { [oldest]: _gone, ...lastProvided } = gangs[g].lastProvided;
        const remaining = gangs[g].memberIds.filter((m) => m !== oldest);
        // A gang with nobody left is dissolved at once; its kitty goes to its town's council.
        if (remaining.length === 0) {
          const emptied = gangs[g];
          if (emptied.bank > 0) payCouncil(emptied.homeId ? townOfBuilding(emptied.homeId) : town, emptied.bank);
          else if (emptied.bank < 0) debtsForgivenToday += -emptied.bank;
          delete gangs[g];
          continue;
        }
        gangs[g] = { ...gangs[g], memberIds: remaining, lastProvided };
      }
      // Council seats: they leave the council's staff, its councillors, and its mayor's post.
      for (const c of Object.keys(councils)) {
        const seat = councils[c];
        const onStaff = seat.staff.some((w) => w.personId === oldest);
        const wasCouncillor = seat.councillors?.includes(oldest) ?? false;
        if (!onStaff && !wasCouncillor && seat.mayor !== oldest) continue;
        councils[c] = {
          ...seat,
          staff: seat.staff.filter((w) => w.personId !== oldest),
          ...(seat.councillors ? { councillors: seat.councillors.filter((id) => id !== oldest) } : {}),
          ...(seat.mayor === oldest ? { mayor: null } : {}),
        };
      }
      delete officers[oldest];
      delete politicians[oldest];
      delete people[oldest];
      departedSoFar = rememberDeparture(departedSoFar, oldest, { name: dead.name, day: world.day, townId: town, fate: 'killed' });
      events.push({ type: 'passed-away', day: world.day, marketId: null, ownerId: oldest, townId: town });
    }
  }

  const careers = runCareers(people, gangs, markets, world.day, roll, world.towns, creatureRoll, livingWageIn, (townId) => roofRent(rents.get(townId) ?? 100, townId));
  ({ people, gangs } = careers);
  // Anyone out of a gang (it fell apart, or they were jailed) who owns a business runs it.
  const ownsBusiness = new Set(Object.values(markets).map((m) => m.ownerId));
  for (const id of Object.keys(people).sort()) {
    if (people[id].role === 'unemployed' && ownsBusiness.has(id)) people[id] = { ...people[id], role: 'shop-owner' };
  }
  // Workers who went to a gang walk out of their jobs.
  for (const id of careers.quit) {
    const market = Object.values(markets).find((m) => m.workers.some((w) => w.personId === id));
    if (!market) continue;
    const { market: smaller, worker } = letGo(market, (w) => w.personId === id);
    markets[market.id] = smaller;
    events.push({ type: 'job', day: world.day, marketId: market.id, ownerId: market.ownerId, workerId: id, change: 'quit', wage: worker.wage, ...(worker.duty ? { duty: worker.duty } : {}) });
  }
  events.push(...careers.events);

  // People move with the work, but never out of the world: the broke
  // who've given up on their town move to another (home owners stay put),
  // and towns with jobs nobody can take draw the jobless from nearby.
  const departed = departedSoFar;
  const homeOwners = new Set(Object.entries(world.property).flatMap(([b, p]) => (buildingById(b).kind === 'home' ? [p.ownerId] : [])));
  /** People who have moved today: nobody moves twice in a day (2026-12-10: several towns short of workers could pull the same person). */
  const movedToday = new Set<string>();
  const move = (id: string, to: { townId: string; homeId: string }, reason: MovedEvent['reason']) => {
    movedToday.add(id);
    const from = people[id].townId;
    people[id] = { ...people[id], townId: to.townId, homeId: to.homeId, homeless: false };
    events.push({ type: 'moved', day: world.day, marketId: null, ownerId: id, fromTownId: from, townId: to.townId, reason });
  };
  // (How many different kinds of business each town has: the livelier, the more it draws people.)
  const kindsIn = new Map(world.towns.map((t) => [t, new Set(Object.values(markets).filter((m) => !m.wrecked && townOfBuilding(m.buildingId) === t).map((m) => m.kind)).size]));
  for (const id of careers.leaving) {
    if (homeOwners.has(id)) continue;
    const to = townToMoveTo(people[id].townId, world.towns, kindsIn, people, built);
    if (to) move(id, to, townsNeedingWorkers.has(to.townId) ? 'work' : 'fresh-start');
  }
  // Renters now and then look for somewhere cheaper, so rents rise where people go and fall where they leave.
  if (MIGRATION_RULES.rentLookChancePercent > 0) {
    const asking = new Map(rents);
    const staysPut = new Set([...Object.values(councils).flatMap((c) => [...(c.councillors ?? []), ...c.staff.map((w) => w.personId)]), ...Object.keys(world.politicians)]);
    for (const id of Object.keys(people).sort()) {
      const p = people[id];
      if (isPlayer(id) || (p.role !== 'worker' && p.role !== 'unemployed') || !p.homeId || p.homeless || p.jailedUntil !== null || p.vampire || p.look) continue;
      if (buildingById(p.homeId).kind !== 'home' || homeOwners.has(id) || staysPut.has(id) || movedToday.has(id)) continue;
      if (roll() * 100 >= MIGRATION_RULES.rentLookChancePercent) continue;
      const to = cheaperTown(p.townId, world.towns, asking, people, built);
      if (!to) continue;
      shiftRents(asking, p.townId, to.townId, built);
      move(id, to, 'rent');
    }
  }
  const newbornMoney = MIGRATION_RULES.newbornMoney ?? averageShare(world);
  // Someone sleeping rough who can pay a few days' rent takes a room in a home with room in their town.
  const full = new Set<string>();
  for (const id of Object.keys(people).sort()) {
    const p = people[id];
    if (!p.homeless || p.jailedUntil !== null || p.role === 'gang-member' || full.has(p.townId)) continue;
    if (p.bank + inTheBank(id) < roofRent(rents.get(p.townId) ?? 100, p.townId) * HOME_RULES.paymentsToBuy) continue;
    const homeId = homeWithRoom(p.townId, people, built);
    if (homeId) people[id] = { ...p, homeId, homeless: false };
    else full.add(p.townId);
  }
  const everyone = Object.keys(people).sort();
  for (const townId of world.towns) {
    if (!townsNeedingWorkers.has(townId) || roll() * 100 >= MIGRATION_RULES.arrivalChancePercent) continue;
    const homeId = homeWithRoom(townId, people, built);
    if (!homeId) continue;
    const mover = nearestTowns(townId, world.towns)
      .map((t) =>
        everyone.find((id) => !isPlayer(id) && !movedToday.has(id) && people[id].townId === t && people[id].role === 'unemployed' && people[id].homeless && isHireable(people[id]) && !homeOwners.has(id)),
      )
      .find((id) => id !== undefined);
    if (mover) move(mover, { townId, homeId }, 'work');
  }
  // People in each county come of age now and then, in towns with a room: the bigger the town, the likelier.
  const counties = new Map<string, string[]>();
  for (const t of world.towns) counties.set(countyOf(t), [...(counties.get(countyOf(t)) ?? []), t]);
  for (const towns of [...counties.values()]) {
    const living = Object.values(people).filter((p) => towns.includes(p.townId)).length;
    for (let n = newcomersToday(living, MIGRATION_RULES.comeOfAgePerThousandADay, roll()); n > 0; n--) {
      const townId = townOfNewcomer(towns, people, built, roll());
      if (!townId) continue;
      const usedNames = new Set([...Object.values(people), ...Object.values(departed)].map((p) => p.name));
      const usedIds = new Set([...Object.keys(people), ...Object.keys(departed)]);
      // (With the newborn money printed into their wallet, 2026-12-10.)
      const { id, person } = inventPerson(roll, usedNames, usedIds, 'unemployed', newbornMoney, homeWithRoom(townId, people, built), townId);
      people[id] = { ...person, arrivedDay: world.day };
      moneyPrintedToday += newbornMoney;
      events.push({ type: 'came-of-age', day: world.day, marketId: null, ownerId: id, townId });
    }
  }

  // A town emptied by a disaster fills up again: a newcomer a day once the air is clear, with a newborn's money like anyone who
  // comes of age, renting from whoever owns the homes now. A town that's as big as it was (or has no room left) is done.
  const resettling: NonNullable<WorldState['resettling']> = {};
  for (const [townId, plan] of Object.entries(world.resettling ?? {})) {
    const homeId = homeWithRoom(townId, people, built);
    if (world.day >= plan.from && (!homeId || Object.values(people).filter((p) => p.townId === townId).length >= plan.people)) continue;
    resettling[townId] = plan;
    if (world.day < plan.from) continue;
    const usedNames = new Set([...Object.values(people), ...Object.values(departed)].map((p) => p.name));
    const usedIds = new Set([...Object.keys(people), ...Object.keys(departed)]);
    const { id, person } = inventPerson(roll, usedNames, usedIds, 'unemployed', newbornMoney, homeId, townId);
    people[id] = { ...person, arrivedDay: world.day };
    moneyPrintedToday += newbornMoney;
    events.push({ type: 'came-of-age', day: world.day, marketId: null, ownerId: id, townId });
  }

  // Babies are born, into homes with room: the more people, the more babies, and the bigger the town, the likelier.
  for (let n = newcomersToday(Object.keys(people).length, MIGRATION_RULES.bornPerThousandADay, roll()); n > 0; n--) {
    const townId = townOfNewcomer(world.towns, people, built, roll());
    if (townId) {
      const usedNames = new Set([...Object.values(people), ...Object.values(departed)].map((p) => p.name));
      const usedIds = new Set([...Object.keys(people), ...Object.keys(departed)]);
      // (With the newborn money printed into their wallet, 2026-12-10.)
      const { id, person } = inventPerson(roll, usedNames, usedIds, 'unemployed', newbornMoney, homeWithRoom(townId, people, built), townId);
      people[id] = { ...person, arrivedDay: world.day };
      moneyPrintedToday += newbornMoney;
      events.push({ type: 'born', day: world.day, marketId: null, ownerId: id, townId });
    }
  }

  // Everyone pays for food and, unless they live in their gang's house, a roof, as far as their money goes. Gang members buy their food like anyone else (2026-12-07).
  const freeBeds = new Set(
    Object.values(gangs).flatMap((g) => g.memberIds.filter((m) => g.homeId !== null && people[m].homeId === g.homeId)),
  );
  // The cells feed their guests. Bad names fade for anyone out of the gangs.
  // What people spend on food goes into their town's spending, for its
  // shops tomorrow. The roof is rent to whoever owns the home (a person or
  // the council), or a payment on a home of their own; a gang's house is free.
  for (const id of Object.keys(people).sort()) {
    if (!isJailed(people[id])) {
      const housing = freeBeds.has(id)
        ? ({ kind: 'free' } as const)
        : housingFor(id, people[id], property, people[id].homeId ? rents.get(townOfBuilding(people[id].homeId!)) : 100);
      // Anyone short in hand (say, after a luxury) takes the rest from the bank.
      // Needs (a meal at today's price) plus a share of everything they have above a cushion, so the rich spend the most.
      const pre = spendToday(people[id], people[id].bank + inTheBank(id), isPlayer(id), mealPrice, fromPay.get(id));
      const due = pre + (housing.kind === 'rent' ? housing.amount : 0);
      if (people[id].bank < due) withdrawFor(id, due - Math.max(0, people[id].bank));
      const person = people[id];
      const food = Math.min(pre, Math.max(0, person.bank));
      let bank = person.bank - food;
      spending[person.townId] = (spending[person.townId] ?? 0) + food;
      if (housing.kind === 'rent') {
        const paid = Math.min(housing.amount, Math.max(0, bank));
        bank -= paid;
        // Housing on the engine (the user, 2026-12-10): the upkeep share goes into the county's pot for its builders.
        const toUpkeep = Math.round((paid * HOME_RULES.upkeepSharePercent) / 100);
        upkeep[countyOf(housing.townId)] = (upkeep[countyOf(housing.townId)] ?? 0) + toUpkeep;
        payLandlord(housing.landlordId, housing.townId, paid - toUpkeep);
      } else if (person.homeId && property[person.homeId]?.ownerId === id && !freeBeds.has(id)) {
        // Someone in a home of their own pays its upkeep, and nothing more.
        const town = townOfBuilding(person.homeId);
        const due = Math.round((roofRent(rents.get(town) ?? 100, town) * HOME_RULES.upkeepSharePercent) / 100);
        const paid = Math.min(due, Math.max(0, bank));
        bank -= paid;
        upkeep[countyOf(town)] = (upkeep[countyOf(town)] ?? 0) + paid;
      }
      people[id] = { ...people[id], bank };
    }
    people[id] = fadeNotoriety(people[id], world.day, isPlayer(id));
  }

  // Owners pay what's due on what they're buying, wherever they live: to
  // the bank that lent them the money (interest into its till, the rest
  // back into its vault), or, on loans from before the banks, to the
  // council. Too far behind, the lender takes the building and keeps what
  // was paid; anyone living there stays on, renting.
  for (const buildingId of Object.keys(property).sort()) {
    const owned = property[buildingId];
    if (!people[owned.ownerId] || owned.owed === 0) continue;
    if (people[owned.ownerId].bank < owned.payment) withdrawFor(owned.ownerId, owned.payment - people[owned.ownerId].bank);
    const owner = people[owned.ownerId];
    const townId = townOfBuilding(buildingId);
    const paid = payMortgage(owned, owner.bank);
    people[owned.ownerId] = { ...owner, bank: paid.bank };
    const lender = owned.lenderId && banks[owned.lenderId] ? owned.lenderId : null;
    if (lender) {
      const split = splitPayment(owned, paid.paid);
      banks[lender] = { ...banks[lender], vault: banks[lender].vault + split.principal };
      bankIncome(lender, split.interest);
      if (paid.property && owned.ratePercent === undefined) paid.property = { ...paid.property, interest: (owned.interest ?? 0) - split.interest };
    } else payCouncil(townId, paid.paid);
    if (paid.property) property[buildingId] = paid.property;
    else {
      if (lender) property[buildingId] = heldByBank(lender);
      else delete property[buildingId];
      events.push({ type: 'home-lost', day: world.day, marketId: null, ownerId: owned.ownerId, townId, buildingId, owed: owned.owed, lenderId: lender });
    }
  }

  // Utility fees (2026-12-08): each person who owns a building pays the council for it every day, a coin for a home or a
  // share of the rent for a building with a shop in it. Banks and the council pay nothing. A shortfall goes on the owner's
  // account as debt, like any other.
  // Utility fees (2026-12-08): each person who owns a building pays the council for it every day, a coin for a home or a
  // share of the rent for a building with a shop in it. Banks and the council pay nothing. Like living costs, it's paid as
  // far as their money goes (topping up from their accounts first); what they can't pay is not carried as debt.
  const shopRentIn = new Map<string, number>();
  for (const m of Object.values(world.markets)) if (m.kind === 'shop') shopRentIn.set(m.buildingId, m.rent);
  for (const buildingId of Object.keys(property).sort()) {
    const ownerId = property[buildingId].ownerId;
    if (!people[ownerId]) continue;
    const fee = utilityFeeOn(buildingById(buildingId).kind, shopRentIn.get(buildingId));
    if (fee <= 0) continue;
    if (people[ownerId].bank < fee) withdrawFor(ownerId, fee - Math.max(0, people[ownerId].bank));
    const paid = Math.min(fee, Math.max(0, people[ownerId].bank));
    if (paid <= 0) continue;
    people[ownerId] = { ...people[ownerId], bank: people[ownerId].bank - paid };
    payCouncil(townOfBuilding(buildingId), paid);
  }

  // A partner who has left or died has no more share in anything.
  for (const id of Object.keys(markets).sort()) {
    const partners = markets[id].partners;
    if (!partners || Object.keys(partners).every((p) => people[p])) continue;
    const still = Object.fromEntries(Object.entries(partners).filter(([p]) => people[p]));
    const { partners: _gone, ...rest } = markets[id];
    markets[id] = Object.keys(still).length > 0 ? { ...rest, partners: still } : rest;
  }

  // A building whose owner has left or died goes to the bank, if they still
  // owed it money, and otherwise back to the council.
  for (const [buildingId, owned] of Object.entries(property)) {
    if (people[owned.ownerId] || banks[owned.ownerId]) continue;
    if (owned.owed > 0 && owned.lenderId && banks[owned.lenderId]) property[buildingId] = heldByBank(owned.lenderId);
    else delete property[buildingId];
  }

  // The property market (the user's design, 2026-12-02). Every building
  // with a home or a business in it can be bought: from the council cheap,
  // from a bank at its value, or from anyone else by offering more than
  // it's worth. The buyer borrows the whole price from their bank.
  const businessIn = new Map(Object.values(markets).map((m) => [m.buildingId, m]));
  const gangHouses = new Set(Object.values(gangs).flatMap((g) => (g.homeId ? [g.homeId] : [])));
  /** What a building is worth today: a year of its rent (a home's at its town's rent level). */
  const valueOf = (buildingId: string): number => {
    const business = businessIn.get(buildingId);
    if (business) return commercialValue(business.rent);
    const townId = townOfBuilding(buildingId);
    return homeValue(townId, rents.get(townId));
  };
  /** Buildings already sold today, which nobody sells again until tomorrow. */
  const soldToday = new Set<string>();
  // Offers for the player's buildings: lapsed ones, and those whose buyer
  // has gone or building isn't the player's any more, are dropped.
  const buildingOffers: Record<string, BuildingOffer> = {};
  for (const [id, offer] of Object.entries(world.buildingOffers ?? {})) {
    if (offer.untilDay > world.day && people[offer.buyerId] && isPlayer(property[offer.buildingId]?.ownerId ?? '')) buildingOffers[id] = offer;
  }
  /**
   * Someone tries to buy a building: to live in, to trade from, or to let.
   * They pay the council's price or the bank's, or offer the owner around
   * what it's worth (taken only if it's more); their bank lends the whole
   * price, if it can. An owner who sells pays off what they owe on it
   * (interest and all) and keeps the rest. Returns whether they bought it.
   */
  /** The money for a building someone has just sold: they pay off what they owe on it in full, the transfer tax comes out of the rest (to the town's council), and they keep what's left. */
  const paySeller = (sellerId: string, buildingId: string, owned: PropertyState, price: number): void => {
    const loanBank = owned.lenderId && banks[owned.lenderId] ? owned.lenderId : null;
    if (owned.owed > 0 && loanBank) {
      const split = splitPayoff(owned);
      banks[loanBank] = { ...banks[loanBank], vault: banks[loanBank].vault + split.principal };
      bankIncome(loanBank, split.interest);
    } else if (owned.owed > 0) payCouncil(townOfBuilding(buildingId), owned.owed);
    const tax = Math.min(transferTaxOn(price), Math.max(0, price - owned.owed));
    people[sellerId] = { ...people[sellerId], bank: people[sellerId].bank + price - owned.owed - tax };
    if (tax > 0) payCouncil(townOfBuilding(buildingId), tax);
  };
  const tryToBuy = (buyerId: string, buildingId: string, purpose: 'home' | 'business' | 'let'): boolean => {
    const owned = property[buildingId];
    if (owned?.ownerId === buyerId || soldToday.has(buildingId) || gangHouses.has(buildingId)) return false;
    const toPlayer = owned !== undefined && isPlayer(owned.ownerId);
    const value = valueOf(buildingId);
    const sellerId = owned?.ownerId ?? null;
    const fromBank = sellerId !== null && banks[sellerId] !== undefined;
    const fromPerson = sellerId !== null && !fromBank;
    const rel = world.relationships ?? {};
    const base = sellerId === null ? councilPrice(value) : fromBank ? value : offerFor(value, roll());
    // What a person sells for, moved by the seller's feelings, and never below what they still owe the bank on it.
    const price = sellerId === null || fromBank || owned === undefined ? base : Math.max(salePrice(base, rel, sellerId, buyerId), owned.owed);
    const payment = dailyPayment(value);
    const buyer = people[buyerId];
    const canAfford =
      purpose === 'home'
        ? canBuyHome(buyer, false, payment)
        : purpose === 'business'
          ? canBuyCommercial(buyer, payment)
          : canInvest(buyer, buyer.bank + inTheBank(buyerId), price, payment);
    if (!canAfford) return false;
    // Acceptance is judged on the owner's own price, boosted if they like the buyer; hate doesn't stop it.
    if (fromPerson && !acceptsOffer(base * acceptanceBoost(rel, sellerId, buyerId), value, owned.owed, sellsAbove(people[sellerId]))) return false;
    // Nobody sells to another landlord unless they have to (see buildingBids.ts); a tenant or a shopkeeper may still talk them round.
    if (fromPerson && !toPlayer && purpose === 'let' && !mustSell(people[sellerId].bank + inTheBank(sellerId))) return false;
    const nearest = bankFor(buyer.townId);
    if (!nearest) return false;
    const terms = financingFor(buyerId, { savings: buyer.bank + inTheBank(buyerId), jobless: buyer.role === 'unemployed' }, price, payment, nearest);
    const lender = terms && lenderWith(buyer.townId, terms.borrowed);
    if (!terms || !lender) return false;
    const financing = { ...terms, loan: { ...terms.loan, lenderId: lender } };
    // The player's buildings are sold only when they choose to: the buyer
    // makes an offer instead, good for two days, if it beats any standing.
    if (toPlayer) {
      const best = Math.max(0, ...Object.values(buildingOffers).filter((o) => o.buildingId === buildingId).map((o) => o.price));
      if (price <= best) return false;
      const untilDay = world.day + OFFER_RULES.goodForDays;
      buildingOffers[offerId(buyerId, buildingId)] = { buyerId, buildingId, price, day: world.day, untilDay };
      events.push({ type: 'building-offer', day: world.day, marketId: null, ownerId: owned.ownerId, buyerId, buildingId, price, untilDay });
      return false;
    }

    if (people[buyerId].bank < financing.down) withdrawFor(buyerId, financing.down - people[buyerId].bank);
    if (people[buyerId].bank < financing.down) return false;
    people[buyerId] = { ...people[buyerId], bank: people[buyerId].bank - financing.down };
    lend(lender, financing.borrowed);
    if (sellerId === null) councilSale(townOfBuilding(buildingId), price);
    else if (fromBank) banks[sellerId] = { ...banks[sellerId], vault: banks[sellerId].vault + price };
    else paySeller(sellerId, buildingId, owned!, price);
    property[buildingId] = financing.loan;
    soldToday.add(buildingId);
    const business = businessIn.get(buildingId);
    const sale = { day: world.day, ownerId: buyerId, townId: townOfBuilding(buildingId), buildingId, price, value, sellerId, lenderId: lender, owed: property[buildingId].owed };
    if (business) events.push({ type: 'property-bought', ...sale, marketId: business.id, ownBusiness: business.ownerId === buyerId });
    else events.push({ type: 'home-bought', ...sale, marketId: null, toLet: purpose === 'let' });
    return true;
  };

  // Each day some people look to buy: a home to live in (the one they rent,
  // or an empty one in town), the building their business trades from, or
  // any home or business building in their town to let.
  const occupied = new Set(Object.values(people).flatMap((p) => (p.homeId ? [p.homeId] : [])));
  const lettable = new Map<string, string[]>();
  for (const townId of world.towns) {
    lettable.set(
      townId,
      buildingsInWorld(townId, built)
        .filter((b) => (b.kind === 'home' && !gangHouses.has(b.id)) || businessIn.has(b.id))
        .map((b) => b.id),
    );
  }
  const businessesOf = new Map<string, string[]>();
  for (const m of Object.values(markets).sort((a, b) => a.id.localeCompare(b.id))) businessesOf.set(m.ownerId, [...(businessesOf.get(m.ownerId) ?? []), m.buildingId]);
  for (const id of Object.keys(people).sort()) {
    const person = people[id];
    if (person.jailedUntil !== null || isPlayer(id)) continue;
    // A home of their own (not for gang members: the pack houses its own).
    const livesInOwnHome = person.homeId !== null && property[person.homeId]?.ownerId === id;
    if (!livesInOwnHome && roll() < buyChance(person)) {
      const home = homeToBuy(person, (b) => property[b]?.ownerId !== id && !gangHouses.has(b), occupied, buildingsInWorld(person.townId, built));
      if (home && tryToBuy(id, home, 'home')) {
        occupied.add(home);
        if (person.homeId !== home) people[id] = { ...people[id], homeId: home, homeless: false };
      }
    }
    // The building their business trades from.
    const tradesFrom = (businessesOf.get(id) ?? []).find((b) => property[b]?.ownerId !== id);
    if (tradesFrom && roll() < commercialBuyChance(person, true)) tryToBuy(id, tradesFrom, 'business');
    // Something to let.
    if (roll() < commercialBuyChance(person, false)) {
      const choices = lettable.get(person.townId) ?? [];
      if (choices.length > 0) tryToBuy(id, choices[Math.min(choices.length - 1, Math.floor(roll() * choices.length))], 'let');
    }
  }

  // Then everybody with cash to spare who went looking today bids for what's on sale (see buildingBids.ts), one building each. The dice are its own.
  const investDice = new SeededRandom((world.rngSeed ^ 0x1a5e57) >>> 0);
  const savingsNow = (id: string) => people[id].bank + inTheBank(id);
  const looking = new Set(Object.keys(people).sort().filter((id) => investDice.next() < looksChance(people[id]) && !isPlayer(id) && people[id].jailedUntil === null && spareCash(savingsNow(id)) > 0));
  if (looking.size > 0) {
    // (Someone short because they're paying for a new building isn't hard up.)
    const building = new Set(Object.values(sites).map((s) => s.developerId));
    const onSale = [...lettable.values()].flat().filter((b) => {
      const owner = property[b]?.ownerId;
      if (soldToday.has(b) || (owner !== undefined && isPlayer(owner))) return false;
      return owner === undefined || banks[owner] !== undefined || (people[owner] !== undefined && people[owner].homeId !== b && !building.has(owner) && mustSell(savingsNow(owner)));
    });
    for (const buildingId of onSale.map((b) => ({ b, at: investDice.next() })).sort((x, y) => x.at - y.at || x.b.localeCompare(y.b)).map((x) => x.b)) {
      const owned = property[buildingId];
      const sellerId = owned?.ownerId ?? null;
      // (One sale may have been all they needed.)
      if (sellerId !== null && !banks[sellerId] && !mustSell(savingsNow(sellerId))) continue;
      const value = valueOf(buildingId);
      const asking = sellerId === null ? councilPrice(value) : Math.max(value, banks[sellerId] ? 0 : owned.owed);
      const won = settleBids([...looking].filter((id) => id !== sellerId).map((id) => ({ id, most: highestBid(savingsNow(id), value) })), asking);
      if (!won) continue;
      const { id: buyerId, price } = won;
      if (people[buyerId].bank < price) withdrawFor(buyerId, price - people[buyerId].bank);
      if (people[buyerId].bank < price) continue;
      people[buyerId] = { ...people[buyerId], bank: people[buyerId].bank - price };
      if (sellerId === null) councilSale(townOfBuilding(buildingId), price);
      else if (banks[sellerId]) banks[sellerId] = { ...banks[sellerId], vault: banks[sellerId].vault + price };
      else paySeller(sellerId, buildingId, owned, price);
      property[buildingId] = { ownerId: buyerId, owed: 0, payment: 0, missed: 0 };
      soldToday.add(buildingId);
      looking.delete(buyerId);
      const business = businessIn.get(buildingId);
      const sale = { day: world.day, ownerId: buyerId, townId: townOfBuilding(buildingId), buildingId, price, value, sellerId, owed: 0 };
      if (business) events.push({ type: 'property-bought', ...sale, marketId: business.id, ownBusiness: business.ownerId === buyerId });
      else events.push({ type: 'home-bought', ...sale, marketId: null, toLet: people[buyerId].homeId !== buildingId });
    }
  }

  // The councils pay their workers and take on more while they can afford
  // to. (Anyone who has since left, opened a business, joined a gang or
  // gone to the cells is no longer on the staff.)
  const businessStaff = new Set(Object.values(markets).flatMap((m) => m.workers.map((w) => w.personId)));
  const stillFree = (id: string) => people[id]?.role === 'worker' && !businessStaff.has(id);
  const jobless = new Map<string, string[]>();
  for (const id of Object.keys(people).sort()) {
    if (people[id].role !== 'unemployed' || !isHireable(people[id]) || isPlayer(id)) continue;
    jobless.set(people[id].townId, [...(jobless.get(people[id].townId) ?? []), id]);
  }
  const residents = new Map<string, number>();
  for (const p of Object.values(people)) residents.set(p.townId, (residents.get(p.townId) ?? 0) + 1);

  // The County President's special taxes: the owners pay, the President keeps their cut, and the rest goes to the people today.
  let president = world.president;
  let countyFund = world.countyFund ?? 0;
  const jobMoney: Record<string, number> = {};
  const inOffice = presidentOf({ president, people });
  if (president && inOffice) {
    const review = world.day % PRESIDENT_TAX_RULES.reviewDays === 0;
    const taxes = !isPlayer(inOffice) && review ? presidentsTaxes(inOffice, people[inOffice], markets) : taxesInForce(president.taxes ?? {}, markets);
    let raised = 0;
    for (const { ownerId, due } of taxesDue(taxes, markets)) {
      if (!people[ownerId]) continue;
      if (people[ownerId].bank < due) withdrawFor(ownerId, due - people[ownerId].bank);
      const paid = Math.max(0, Math.min(due, people[ownerId].bank));
      people[ownerId] = { ...people[ownerId], bank: people[ownerId].bank - paid };
      raised += paid;
    }
    const { kept, welfare } = shareOut(raised);
    people[inOffice] = { ...people[inOffice], bank: people[inOffice].bank + kept };
    countyFund += welfare;
    president = { ...president, taxes, raised: (president.raised ?? 0) + raised, kept: (president.kept ?? 0) + kept };
    if (review && (Object.keys(taxes).length > 0 || raised > 0)) {
      const list = Object.entries(taxes).map(([kind, percent]) => ({ kind: kind as BusinessKind, percent }));
      events.push({ type: 'special-taxes', day: world.day, marketId: null, ownerId: inOffice, taxes: list, raised: president.raised!, kept: president.kept! });
    }
  }
  if (countyFund > 0) {
    // (The player looks after themselves, and nobody whose bank balance is a debt is paid: it would vanish into it.)
    const savings = Object.fromEntries(Object.keys(people).filter((id) => !isPlayer(id) && !isJailed(people[id]) && people[id].bank >= 0).map((id) => [id, people[id].bank + inTheBank(id)]));
    const needs = Object.fromEntries(
      world.towns.map((id) => [id, { jobless: jobless.get(id)?.length ?? 0, openings: councilJobs(residents.get(id) ?? 0) - council(id).staff.filter((w) => stillFree(w.personId)).length }]),
    );
    const spent = spendWelfare(countyFund, savings, mealPrice, needs);
    for (const [id, coins] of Object.entries(spent.payments)) people[id] = { ...people[id], bank: people[id].bank + coins };
    for (const [townId, coins] of Object.entries(spent.grants)) {
      payCouncil(townId, coins);
      jobMoney[townId] = coins;
    }
    countyFund = spent.left;
  }
  for (const townId of world.towns) {
    const maxStaff = councilJobs(residents.get(townId) ?? 0);
    const ran = runCouncil(council(townId), councilIncome[townId] ?? 0, stillFree, jobless.get(townId) ?? [], maxStaff, world.day, roll, (id) => (people[id]?.bank ?? 0) < 0, jobMoney[townId] ?? 0);
    councils[townId] = ran.council;
    for (const worker of ran.letGo) {
      people[worker.personId] = { ...people[worker.personId], role: 'unemployed' };
      events.push({ type: 'council-job', day: world.day, marketId: null, ownerId: worker.personId, townId, change: 'fired', wage: worker.wage });
    }
    // Staff in debt (a closed business's owner, bankrupt) work unpaid: each day clears the minimum wage of their debt, and
    // once it's clear they go home. The council pays nobody in debt (2026-12-08).
    const cleared: string[] = [];
    for (const worker of ran.council.staff) {
      if (worker === ran.hired) continue;
      const person = people[worker.personId];
      if (person.bank < 0) {
        const worked = Math.min(WORK_RULES.minimumWage, -person.bank);
        people[worker.personId] = { ...person, bank: person.bank + worked };
        debtsForgivenToday += worked;
        if (person.bank + worked >= 0) cleared.push(worker.personId);
        continue;
      }
      people[worker.personId] = { ...person, bank: person.bank + paidOf(worker) };
    }
    if (cleared.length > 0) {
      councils[townId] = { ...councils[townId], staff: councils[townId].staff.filter((w) => !cleared.includes(w.personId)) };
      for (const id of cleared) people[id] = { ...people[id], role: 'unemployed' };
    }
    if (ran.hired) {
      people[ran.hired.personId] = { ...people[ran.hired.personId], role: 'worker' };
      events.push({ type: 'council-job', day: world.day, marketId: null, ownerId: ran.hired.personId, townId, change: 'hired', wage: ran.hired.wage });
    }
  }


  // Each port and railroad pays its staff out of the day's export fees, hires or lets go as those fees allow, and its owner
  // keeps the rest. (Money paid to a hub with no owner left goes to its town's council, so none is lost.)
  const shipping: Record<string, ShippingHub> = {};
  for (const hubRecord of hubList) {
    const seekers = (jobless.get(hubRecord.townId) ?? []).filter((id) => people[id]?.role === 'unemployed' && id !== hubRecord.ownerId);
    const ran = runShippingHub(hubRecord, hubFees[hubRecord.id] ?? 0, stillFree, seekers, world.day, roll);
    // An owner who has left the world leaves the hub to its town's council.
    const ownerGone = ran.hub.ownerId !== null && !people[ran.hub.ownerId];
    shipping[hubRecord.id] = ownerGone ? { ...ran.hub, ownerId: null } : ran.hub;
    for (const worker of ran.hub.staff) {
      if (worker === ran.hired) continue;
      if (!ran.letGo.includes(worker) && people[worker.personId]) {
        people[worker.personId] = { ...people[worker.personId], bank: people[worker.personId].bank + worker.wage };
      }
    }
    for (const worker of ran.letGo) people[worker.personId] = { ...people[worker.personId], role: 'unemployed' };
    if (ran.hired) people[ran.hired.personId] = { ...people[ran.hired.personId], role: 'worker' };
    if (ran.profit > 0) {
      const owner = ran.hub.ownerId;
      if (owner !== null && people[owner]) people[owner] = { ...people[owner], bank: people[owner].bank + ran.profit };
      else payCouncil(hubRecord.townId, ran.profit);
    }
  }

  // What each council has beyond its reserve goes to its hungry people as a daily allowance: those who still can't pay for a
  // day's food after buying what they could (2026-12-09). Each gets food plus 2 coins, so they eat and have 2 over.
  const eligible = new Map<string, string[]>();
  for (const id of Object.keys(people).sort()) {
    if (isJailed(people[id]) || people[id].bank + inTheBank(id) >= mealPrice) continue;
    const list = eligible.get(people[id].townId);
    if (list) list.push(id);
    else eligible.set(people[id].townId, [id]);
  }
  for (const townId of world.towns) {
    const poor = eligible.get(townId) ?? [];
    const each = allowanceEach(council(townId), poor.length);
    if (each === 0) continue;
    for (const id of poor) people[id] = { ...people[id], bank: people[id].bank + each };
    councils[townId] = { ...council(townId), treasury: council(townId).treasury - each * poor.length };
    events.push({ type: 'allowance-paid', day: world.day, marketId: null, ownerId: null, townId, each, recipientIds: poor });
  }

  // A building site whose developer is gone (killed, or left the county) is given up: the plot is empty again.
  for (const siteId of Object.keys(sites).sort()) {
    if (people[sites[siteId].developerId]) continue;
    events.push({ type: 'building-abandoned', day: world.day, marketId: null, ownerId: sites[siteId].developerId, townId: townOfBuilding(siteId), buildingId: siteId });
    delete sites[siteId];
  }
  // A site with no builder, or whose builder has closed, goes to the county's least busy firm (if it has one).
  const firmsIn = new Map<string, FoodMarketState[]>();
  for (const m of Object.values(markets)) {
    if (m.kind !== 'builder') continue;
    const county = countyOf(townOfBuilding(m.buildingId));
    firmsIn.set(county, [...(firmsIn.get(county) ?? []), m]);
  }
  for (const siteId of Object.keys(sites).sort()) {
    const site = sites[siteId];
    if (site.builderId && markets[site.builderId]?.kind === 'builder') continue;
    const firm = leastBusy(firmsIn.get(countyOf(townOfBuilding(siteId))) ?? [], sites, repairs);
    sites[siteId] = { ...site, builderId: firm?.id ?? null };
  }
  // So does a lot whose tree company has gone.
  for (const siteId of Object.keys(sites).sort()) {
    const { clearing } = sites[siteId];
    if (!clearing || !beingCleared(sites[siteId]) || (clearing.companyId && markets[clearing.companyId])) continue;
    sites[siteId] = { ...sites[siteId], clearing: { ...clearing, companyId: freestTreeCompany(countyOf(townOfBuilding(siteId)), markets, sites)?.id ?? null } };
  }
  // A repair of a business that's gone (or no longer wrecked) is called off;
  // one with no builder, or whose builder has closed, goes to the county's
  // least busy firm.
  for (const marketId of Object.keys(repairs).sort()) {
    const job = repairs[marketId];
    if (!markets[marketId]?.wrecked) {
      delete repairs[marketId];
      continue;
    }
    if (repairDone(job) || (job.builderId && markets[job.builderId]?.kind === 'builder')) continue;
    const firm = leastBusy(firmsIn.get(countyOf(townOfBuilding(markets[marketId].buildingId))) ?? [], sites, repairs);
    repairs[marketId] = { ...job, builderId: firm?.id ?? null };
  }

  // Anyone carrying more than 6 creatures now (a stolen guard, a closed
  // business's pens) boards the rest: an NPC their weakest, the player the
  // last in their party. Anyone whose kennel closed today moves to another.
  // With no kennel in reach, an NPC lets them go; the player's are held until
  // one opens. Tomorrow's board is paid tomorrow.
  for (const id of Object.keys(people).sort()) {
    const person = people[id];
    const over = (person.creatures?.length ?? 0) > MAX_PARTY_SIZE;
    const moving = person.kennel !== undefined && !kennelOpen(markets, person.kennel.at);
    if (!over && !moving) continue;
    const carried = person.creatures ?? [];
    const split = !over ? { carried: [...carried], boarded: [] } : isPlayer(id) ? { carried: carried.slice(0, MAX_PARTY_SIZE), boarded: carried.slice(MAX_PARTY_SIZE) } : arranged(carried);
    const all = [...(person.kennel?.creatures ?? []), ...split.boarded];
    const at = kennelFor(id, markets, openKennels(markets));
    const { kennel: _was, ...without } = person;
    if (!at && !isPlayer(id)) {
      people[id] = { ...without, creatures: split.carried };
      events.push({ type: 'kennel', day: world.day, marketId: null, ownerId: id, turnedOut: all.map((c) => c.speciesId) });
      continue;
    }
    people[id] = { ...without, creatures: split.carried, kennel: { at, creatures: all } };
  }

  // Advertising: a shop losing its town's custom may buy a campaign from a media company in its county, paid from its owner's savings. It runs from tomorrow.
  const ads = buyCampaigns(markets, world.campaigns ?? {}, world.day + 1, advertisingRandom(world.rngSeed, world.day), {
    townOf: (shop) => townOfBuilding(shop.buildingId),
    pay: (ownerId, companyId, cost) => {
      if (savingsOf({ people, banks }, ownerId) < cost) return false;
      if (people[ownerId].bank < cost) withdrawFor(ownerId, cost - people[ownerId].bank);
      people[ownerId] = { ...people[ownerId], bank: people[ownerId].bank - cost };
      markets[companyId] = { ...markets[companyId], cash: markets[companyId].cash + cost };
      return true;
    },
    mediaFor: (shop) => {
      const county = countyOf(townOfBuilding(shop.buildingId));
      const companies = Object.values(markets)
        .filter((m) => m.kind === 'media' && !m.wrecked && countyOf(townOfBuilding(m.buildingId)) === county)
        .sort((a, b) => a.price - b.price || a.id.localeCompare(b.id));
      return companies[0]?.id ?? null;
    },
  });

  // Last thing: everyone puts what they have beyond their cash in hand into
  // the bank, or tops their cash back up from it.
  for (const id of Object.keys(people).sort()) settleAccount(id);

  // (Built and sites are left out when there are none, so they mustn't come over from yesterday.)
  const { built: _built, sites: _sites, loans: _loans, offers: _offers, buildingOffers: _buildingOffers, repairs: _repairs, campaigns: _campaigns, playerCampaign: _playerCampaign, presidentialCampaign: _presidentialCampaign, bargains: _bargains, countyFund: _countyFund, resettling: _resettling, stolenGuards: _stolenGuards, seenToday: _seen, reasons: _reasons, ...yesterday } = world;
  // Election days (elections.ts): the towns that vote today, and the county if its Federal election falls today.
  const voting = electionsOn(world.day, world.towns);
  const electors = (townId: string | null) => Object.values(people).filter((p) => p.jailedUntil === null && (townId === null || p.townId === townId)).length;
  for (const townId of voting.towns) events.push({ type: 'election-day', day: world.day, marketId: null, ownerId: null, townId, electors: electors(townId) });
  if (voting.federal) events.push({ type: 'election-day', day: world.day, marketId: null, ownerId: null, townId: null, electors: electors(null) });
  // Council elections in those towns: the councillors and mayor are set, and anyone voted out loses the office.
  let electedPoliticians = politicians;
  // The player's plan (playerElection.ts) is used at the vote in their own town, and then cleared.
  let campaign: PlayerCampaign | undefined = world.playerCampaign;
  const playerTownId = people[PLAYER_ID]?.townId;
  for (const townId of voting.towns) {
    const plan = campaignInputFor(campaign, playerTownId, townId);
    if (campaign && townId === (campaign.townId ?? playerTownId)) campaign = undefined;
    // What the player means to spend comes out of the bank first.
    const planned = plan.bids.reduce((sum, b) => sum + b.amount, 0) + (plan.ads[PLAYER_ID] ?? 0);
    if (planned > 0 && planned > people[PLAYER_ID].bank) withdrawFor(PLAYER_ID, planned - people[PLAYER_ID].bank);
    const ran = runCouncilElection({
      ads: plan.ads,
      mediaFor: (id) => adCompanyFor(id, townId, markets, world.towns),
      playerStands: plan.playerStands,
      bids: plan.bids,
      townId,
      day: world.day,
      relationships: world.relationships ?? {},
      seed: electionSeed(world.rngSeed, world.day, townId),
      people,
      politicians: electedPoliticians,
      council: councils[townId] ?? createCouncil(),
      buildings: buildingsInWorld(townId, built).filter((b) => b.kind !== 'municipal').length,
      ownsBusiness: (id) => Object.values(markets).some((m) => m.ownerId === id),
      markets,
      gangs,
      officers,
      seatedElsewhere: (id) => Object.entries(councils).some(([other, c]) => other !== townId && (c.councillors ?? []).includes(id)),
    });
    people = ran.people;
    electedPoliticians = ran.politicians;
    for (const id of Object.keys(ran.markets)) markets[id] = ran.markets[id];
    gangs = ran.gangs;
    officers = ran.officers;
    councils[townId] = ran.council;
    events.push({ type: 'council-election', marketId: null, ownerId: null, ...ran.result });
  }

  // The presidential election: every town votes at once. The new mayors above may be standing in it.
  if (voting.federal) {
    const previous = presidentOf({ president, people });
    const seed = electionSeed(world.rngSeed, world.day, 'president');
    const plan = presidentialInput(world.presidentialCampaign);
    const candidates = [...new Set([...presidentialNominees(people, councils, previous, seed), ...plan.stands])];
    const bids = [...plan.bids, ...presidentialBids(candidates, people, gangs, (id) => people[id].bank + inTheBank(id))];
    const ads = candidates.flatMap((id): ElectionAds[] => {
      const coins = isPlayer(id) ? (world.presidentialCampaign?.ads ?? 0) : adBudget(people[id], people[id].bank + inTheBank(id));
      const companyId = coins > 0 ? adCompanyFor(id, people[id].townId, markets, world.towns) : null;
      return companyId ? [{ candidateId: id, companyId, coins }] : [];
    });
    // Whoever means to bribe or advertise gets the money out of the bank first.
    for (const id of candidates) {
      const offered = bids.reduce((sum, b) => sum + (b.candidateId === id ? b.amount : 0), 0) + (ads.find((a) => a.candidateId === id)?.coins ?? 0);
      if (people[id] && offered > people[id].bank) withdrawFor(id, offered - people[id].bank);
    }
    const ran = runPresidentialElection({ day: world.day, seed, people, gangs, candidates, bids, ads, previous, relationships: world.relationships ?? {} });
    people = ran.people;
    gangs = ran.gangs;
    for (const { companyId, coins } of ran.result.ads ?? []) markets[companyId] = paidForAds(markets[companyId], coins);
    if (ran.result.winner) president = ran.result.winner === previous && president ? president : { id: ran.result.winner, since: world.day };
    events.push({ type: 'presidential-election', marketId: null, ownerId: null, ...ran.result });
  }

  const promoted = promoteOfficers(officers, people, events, world.day);
  officers = promoted.officers;
  events.push(...promoted.events);
  gangs = replaceLostLeaders(gangs, people, markets);
  // A business being paid for is its buyer's outright if the one they bought it from has died today.
  // (One that changed trade today has a new id.)
  for (const e of events) {
    if (e.type !== 'changed-trade') continue;
    for (const [id, loan] of Object.entries(loans)) {
      if (loan.marketId !== e.formerId) continue;
      delete loans[id];
      loans[loanId(loan.borrowerId, e.marketId)] = { ...loan, marketId: e.marketId };
    }
  }
  const owing = Object.fromEntries(Object.entries(loans).filter(([, l]) => !l.sellerId || (people[l.sellerId] && people[l.borrowerId])));
  // A repair whose builder firm has closed or changed kind goes unclaimed, so another builder firm can take it on (2026-12-08).
  for (const [id, job] of Object.entries(repairs)) {
    if (job.builderId !== null && markets[job.builderId]?.kind !== 'builder') repairs[id] = { ...job, builderId: null };
  }
  // A business sold later today is no longer its old owner's to bargain for, so its bargain is dropped.
  const bargainsLeft = Object.fromEntries(Object.entries(bargainsNow.bargains).filter(([id, b]) => markets[id]?.ownerId === b.ownerId));
  const relationships = pruneGone(applyFairWages(applyInteractions(yesterday.relationships ?? {}, events), markets), (id) => people[id] !== undefined);
  const reasons = liveReasons(reasonsAfter(world, events, markets), relationships);
  return {
    world: {
      ...yesterday,
      ...(campaign ? { playerCampaign: campaign } : {}),
      ...(president ? { president } : {}),
      ...(countyFund > 0 ? { countyFund } : {}),
      ...(Object.keys(resettling).length > 0 ? { resettling } : {}),
      ...(world.presidentialCampaign && !voting.federal ? { presidentialCampaign: world.presidentialCampaign } : {}),
      ...(Object.keys(bargainsLeft).length > 0 ? { bargains: bargainsLeft } : {}),
      day: world.day + 1,
      rngSeed: random.seed,
      // The food price where it has drifted to (see chainEngine.ts).
      prices: { ...(world.prices ?? {}), food: foodPriceTomorrow, luxury: luxuryPriceTomorrow, building: loadPriceTomorrow, ...wantsPricesTomorrow },
      people,
      markets,
      gangs: withoutGoneRackets(gangs, markets, new Set(events.filter((e) => e.type === 'shop-closed').map((e) => (e as { marketId: string }).marketId))),
      officers,
      politicians: electedPoliticians,
      councils,
      property,
      banks,
      spending,
      upkeep,
      departed,
      debtsForgiven: (world.debtsForgiven ?? 0) + debtsForgivenToday + business.forgiven,
      moneyPrinted: (world.moneyPrinted ?? 0) + moneyPrintedToday,
      ...(Object.keys(shopRents).length > 0 ? { shopRents } : {}),
      ...(Object.keys(built).length > 0 ? { built } : {}),
      ...(Object.keys(sites).length > 0 ? { sites } : {}),
      ...(Object.keys(owing).length > 0 ? { loans: owing } : {}),
      ...(Object.keys(offers).length > 0 ? { offers } : {}),
      ...(Object.keys(buildingOffers).length > 0 ? { buildingOffers } : {}),
      ...(Object.keys(repairs).length > 0 ? { repairs } : {}),
      ...(Object.keys(business.failedLately).length > 0 ? { failedLately: business.failedLately } : {}),
      // (Port staff who have since become politicians or gone to the cells are no longer on the books.)
      ...(Object.keys(shipping).length > 0
        ? { shipping: Object.fromEntries(Object.entries(shipping).map(([id, h]) => [id, { ...h, staff: h.staff.filter((w) => people[w.personId]?.role === 'worker') }])) }
        : {}),
      ...(Object.keys(ads.campaigns).length > 0 ? { campaigns: ads.campaigns } : {}),
      ...(stolenNow.length > 0 ? { stolenGuards: stolenNow } : {}),
      events: [...world.events, ...events].slice(-MAX_EVENTS),
      relationships,
      ...(Object.keys(reasons).length > 0 ? { reasons } : {}),
    },
    events,
    money,
    food,
  };
}

/**
 * Shops that have failed close for good, and empty storefronts may find
 * someone to open a new business. Closing writes off the debt, lets the
 * workers go, and takes the owner's flat above the shop; the gangs and the
 * police drop it. Opening takes the new owner's savings, makes them a shop
 * owner (leaving a job or a gang), and moves them in upstairs.
 */
function runBusinesses(
  start: {
    people: Record<string, PersonState>;
    markets: Record<string, FoodMarketState>;
    gangs: Record<string, GangState>;
    officers: Record<string, OfficerState>;
    councils: Record<string, CouncilState>;
  },
  day: number,
  roll: () => number,
  towns: readonly string[],
  /** Someone's bank accounts: what they have in them, and taking coins out (as far as the vaults allow; the caller pockets them). */
  bank: { inTheBank: (personId: string) => number; takeOut: (personId: string, want: number) => number },
  /** Buildings put up on plots, which can be taken on like any other. */
  built: Readonly<Record<string, BuiltBuilding>>,
  /** Buildings going up, which tell whether a county wants another builder. */
  sites: Readonly<Record<string, BuildingSite>>,
  /** Repairs booked, which count as builders' work too. */
  repairs: Readonly<Record<string, RepairJob>> = {},
  /** When each kind of business last failed in each town (see WorldState.failedLately). */
  failedBefore: Readonly<Record<string, number>> = {},
  /** Each county's upkeep pot, and today's price of a load: more upkeep than a county's firms can lay wants another firm. */
  upkeepPot: Readonly<Record<string, number>> = {},
  buildingPrice: number = BUILDING_INDUSTRY.price,
  /** Each industry's price today, and the businesses that keep their trade for now: they secure a bank loan, are being advertised, or are a bargain held for the player. */
  trade: { prices?: Readonly<Record<string, number>>; pledged: ReadonlySet<string> } = { pledged: new Set() },
  /** Who owns each building: whoever paid to clear land has first go at working it. */
  landowners: Readonly<Record<string, { ownerId: string }>> = {},
): {
  people: Record<string, PersonState>;
  markets: Record<string, FoodMarketState>;
  gangs: Record<string, GangState>;
  officers: Record<string, OfficerState>;
  events: WorldEvent[];
  /** Debt written off today, from businesses that went bankrupt (see bankruptcy.ts). */
  forgiven: number;
  /** When each kind of business last failed in each town, today's failures added and old ones dropped. */
  failedLately: Record<string, number>;
} {
  const people = { ...start.people };
  // Failures older than the wait are forgotten.
  const failedLately = Object.fromEntries(Object.entries(failedBefore).filter(([, d]) => d > day - BUSINESS_RULES.reopenAfterFailureDays));
  const failedKey = (townId: string, kind: string) => `${townId}|${kind}`;
  /** Whether a business of this kind failed in this town too recently for anyone to try it again. */
  const coolingOff = (townId: string, kind: string) => failedLately[failedKey(townId, kind)] !== undefined;
  let forgiven = 0;
  const markets = { ...start.markets };
  const gangs = { ...start.gangs };
  const officers = { ...start.officers };
  const events: WorldEvent[] = [];
  /** Someone as they look to a seller: with their savings in the bank counted. */
  const withSavings = (id: string): PersonState => ({ ...people[id], bank: people[id].bank + bank.inTheBank(id) });
  /** Gets `cost` into someone's pocket from the bank if need be; whether they have it. */
  const raise = (id: string, cost: number): boolean => {
    if (people[id].bank < cost) people[id] = { ...people[id], bank: people[id].bank + bank.takeOut(id, cost - people[id].bank) };
    return people[id].bank >= cost;
  };
  /** Someone with the money for a business of `cost` in a town, picked by keenness, or null. */
  const someoneToTakeOn = (cost: number, townId: string, not?: string): string | null =>
    pickWeighted(
      Object.keys(people)
        .sort()
        .filter((id) => id !== not && !isPlayer(id) && canOpenShop(withSavings(id), cost, day))
        .map((id) => ({ item: id, weight: keennessToOpen(withSavings(id), cost, townId) })),
      roll,
    );
  /**
   * A new owner pays and leaves any job they had. A gang member stays in
   * the gang and in its house (the user's design, 2026-12-02): the
   * business is a front, which no gang squeezes. Someone who already owns
   * a business stays where they live. Anyone else becomes a shop owner and
   * moves in upstairs.
   */
  const takeOn = (ownerId: string, buildingId: string, cost: number) => {
    for (const other of Object.keys(markets)) {
      const workers = markets[other].workers.filter((w) => w.personId !== ownerId);
      if (workers.length !== markets[other].workers.length) markets[other] = { ...markets[other], workers };
    }
    const before = people[ownerId];
    const inGang = before.role === 'gang-member';
    const ownsAnother = Object.values(markets).some((m) => m.ownerId === ownerId && m.buildingId !== buildingId);
    people[ownerId] = {
      ...before,
      bank: before.bank - cost,
      ...(inGang
        ? {}
        : ownsAnother
          ? { role: 'shop-owner' as const }
          : { role: 'shop-owner' as const, homeId: buildingId, homeless: false, townId: townOfBuilding(buildingId) }),
    };
    if (inGang) {
      const fronts = new Set(Object.values(markets).filter((m) => m.buildingId === buildingId).map((m) => m.id));
      for (const gangId of Object.keys(gangs)) {
        const rackets = Object.fromEntries(Object.entries(gangs[gangId].rackets).filter(([id]) => !fronts.has(id)));
        gangs[gangId] = { ...gangs[gangId], rackets };
      }
    }
  };

  for (const id of Object.keys(markets).sort()) {
    const market = markets[id];
    const owner = people[market.ownerId];
    // A declared bankruptcy closes the business at once; a shop that fails on its own closes as before (see hasFailed).
    const declared = market.bankruptcyDeclared === true && market.kind !== 'bank';
    // So does a business its owner chose to close, and (2026-12-10, the user) an NPC's business after a losing week, whatever
    // the owner is like. Banks and the Colosseum never close this way (see closingRefusal).
    const closable = market.kind !== 'bank' && buildingById(market.buildingId).kind !== 'arena';
    const chosen = closable && market.closeDeclared === true;
    // A builder firm with work on its books is waiting for bricks, not failing: it isn't judged until the work is done.
    const booked = market.kind === 'builder' && (Object.values(sites).some((x) => x.builderId === id) || Object.values(repairs).some((r) => r.builderId === id && r.laid < r.loads));
    // The last working link of its kind in its area stays open through a losing week, as long as its owner can carry it
    // (the user, 2026-12-10: keep the chain intact as long as possible). It still closes if it fails outright.
    const lastLink = isLastLink(market, markets);
    const losingWeek = closable && !booked && !lastLink && !isPlayer(market.ownerId) && hasLosingWeek(market);
    if (!declared && !chosen && !losingWeek && !hasFailed(market, owner.bank)) continue;
    // A bank doesn't close: someone with the money takes it on, paying its
    // debts (with the vault and accounts as they are). If nobody can, it
    // carries on in debt.
    if (market.kind === 'bank') {
      const cost = openingCost(market.basePrice);
      const newOwnerId = someoneToTakeOn(cost, townOfBuilding(market.buildingId), market.ownerId);
      if (!newOwnerId || !raise(newOwnerId, cost)) continue;
      const stillOwns = Object.values(markets).some((m) => m.id !== id && m.ownerId === market.ownerId);
      people[market.ownerId] = {
        ...owner,
        ...(owner.role === 'shop-owner' && !stillOwns ? { role: 'unemployed' as const } : {}),
        ...(owner.homeId === market.buildingId ? { homeId: null, homeless: true } : {}),
      };
      // (The player's guard goes home; anyone else's stays with the bank.)
      const { guard, ...unguarded } = markets[id];
      if (guard && isPlayer(market.ownerId)) people[market.ownerId] = takenHome(people[market.ownerId], guard, MAX_PARTY_SIZE);
      markets[id] = { ...(isPlayer(market.ownerId) ? unguarded : markets[id]), ownerId: newOwnerId, cash: market.cash + cost };
      takeOn(newOwnerId, market.buildingId, cost);
      events.push({ type: 'bank-taken-over', day, marketId: id, ownerId: newOwnerId, formerOwnerId: market.ownerId, cost });
      continue;
    }
    delete markets[id];
    // A business that failed (not one its owner simply chose to close) puts others off its kind in that town for a while.
    if (!chosen) failedLately[failedKey(townOfBuilding(market.buildingId), market.kind)] = day;
    for (const worker of market.workers) people[worker.personId] = { ...people[worker.personId], role: 'unemployed' };
    const stillOwns = Object.values(markets).some((m) => m.ownerId === market.ownerId);
    // A creature store's creatures go home with its owner (the player keeps no more than a party's worth; the rest are let go).
    // ...and so does a guard.
    const herd = [...(owner.creatures ?? []), ...(market.pens ?? []), ...(market.guard ? [market.guard] : [])];
    people[market.ownerId] = {
      ...owner,
      ...(market.pens?.length || market.guard ? { creatures: herd } : {}),
      ...(owner.role === 'shop-owner' && !stillOwns ? { role: 'unemployed' as const } : {}),
      ...(owner.homeId === market.buildingId ? { homeId: null, homeless: true } : {}),
    };
    // ...and the ones on display go back to whoever left them there.
    for (const c of market.consigned ?? []) {
      const home = people[c.sellerId] ? c.sellerId : market.ownerId;
      people[home] = isPlayer(home) ? takenHome(people[home], c.creature, MAX_PARTY_SIZE) : { ...people[home], creatures: [...(people[home].creatures ?? []), c.creature] };
    }
    for (const gangId of Object.keys(gangs)) {
      const { [id]: _dropped, ...rackets } = gangs[gangId].rackets;
      gangs[gangId] = { ...gangs[gangId], rackets };
    }
    for (const officerId of Object.keys(officers)) {
      const { [id]: _dropped, ...beats } = officers[officerId].beats;
      officers[officerId] = { ...officers[officerId], beats };
    }
    // Debts (2026-12-09, see bankruptcy.ts). A bankrupt owner's savings pay the creditors first, as far as they go, and the
    // rest is written off (counted in debtsForgiven, so no money is created or lost). Without bankruptcy, the debt moves onto the
    // owner's bank account, to be worked off on a county job (see runCouncil).
    const debt = Math.max(0, -market.cash);
    let writtenOff = 0;
    let bankrupt = false;
    if (market.cash >= 0) people[market.ownerId] = { ...people[market.ownerId], bank: people[market.ownerId].bank + market.cash };
    else if (declared || BANKRUPTCY_RULES.failureIsBankruptcy) {
      raise(market.ownerId, debt);
      const paid = Math.min(Math.max(0, people[market.ownerId].bank), debt);
      writtenOff = debt - paid;
      bankrupt = declared || writtenOff > 0;
      people[market.ownerId] = {
        ...people[market.ownerId],
        bank: people[market.ownerId].bank - paid,
        ...(bankrupt ? { bankruptUntil: day + BANKRUPTCY_RULES.banDays } : {}),
      };
    } else people[market.ownerId] = { ...people[market.ownerId], bank: people[market.ownerId].bank + market.cash };
    forgiven += writtenOff;
    events.push({
      type: 'shop-closed',
      day,
      marketId: id,
      ownerId: market.ownerId,
      debt,
      buildingId: market.buildingId,
      ...(bankrupt ? { bankrupt: true, writtenOff } : {}),
    });
  }

  /** What each person living in a town has, wallet and bank together (and what their pay adds to their spending). */
  const fromPay = payAsSavings({ people, markets });
  const savingsIn = (townId: string) => Object.keys(people).filter((id) => people[id].townId === townId).map((id) => people[id].bank + bank.inTheBank(id) + (fromPay.get(id) ?? 0));
  /**
   * Whether a county's upkeep pot holds more work than its firms can lay in the days that count as booked up (2026-12-10):
   * room for another firm.
   */
  const upkeepOutgrows = (county: string): boolean => {
    const firms = Object.values(markets).filter((m) => m.kind === 'builder' && !m.wrecked && countyOf(townOfBuilding(m.buildingId)) === county);
    const pace = firms.reduce((sum, f) => sum + crewPace(f), 0);
    const loads = (upkeepPot[county] ?? 0) / Math.max(1, buildingPrice);
    return loads > BUILD_RULES.bookedUpDays * Math.max(1, pace);
  };
  /** Whether a county has room for another builder firm: it has none, all are booked up, or the upkeep is more than they can lay. */
  const wantsBuilder = (county: string): boolean =>
    wantsAnotherBuilder(Object.values(markets).filter((m) => m.kind === 'builder' && countyOf(townOfBuilding(m.buildingId)) === county), sites, repairs) || upkeepOutgrows(county);
  // Too many food shops (2026-12-23): in a town where none is busy, a struggling owner may change trade, keeping the
  // building, the till and the staff. The kind is drawn by its industry's share of spending, as for an empty storefront.
  // The towns with the most food shops go first. Struggling: it brings its owner less than a hired hand earns.
  const foodShopsIn = (t: string) => Object.values(markets).filter((m) => m.kind === 'shop' && townOfBuilding(m.buildingId) === t).length;
  const wagesPaid = Object.values(markets).flatMap((m) => m.workers.map((w) => w.wage));
  const usualWage = wagesPaid.length === 0 ? hiringLine() : wagesPaid.reduce((a, b) => a + b, 0) / wagesPaid.length;
  for (const townId of [...towns].map((t) => ({ t, shops: foodShopsIn(t) })).sort((a, b) => b.shops - a.shops || a.t.localeCompare(b.t)).map((x) => x.t)) {
    if (roll() * 100 >= BUSINESS_RULES.changeTradeChancePercent) continue;
    // A builder firm first, where the county wants one: building sites would wait for an empty storefront otherwise.
    const builds = TOWNS[townId].type !== 'rural' && tooManyShops(townId, markets) && !coolingOff(townId, 'builder') && wantsBuilder(countyOf(townId));
    const kind = builds ? 'builder' : pickWeighted(
      tradesToChangeTo(townId, savingsIn(townId), markets, trade.prices).map((k) => ({ item: k, weight: SPENDING_RULES.wantsSplitPercent[storefrontIndustryOf(k)!.industry.id] })),
      roll,
    );
    if (!kind) continue;
    // (The player's shops are theirs to change. A shop with a name of its own, like Marta's, keeps its trade: the story knows it.)
    const shop = Object.values(markets)
      .filter((m) => m.kind === 'shop' && townOfBuilding(m.buildingId) === townId && !m.wrecked && !m.bankruptcyDeclared && !isPlayer(m.ownerId) && !trade.pledged.has(m.id) && /-shop-\d+$/.test(m.id))
      .filter((m) => m.profitHistory.length >= BANKRUPTCY_RULES.losingDaysToClose && averageProfit(m) < usualWage)
      .sort((a, b) => averageProfit(a) - averageProfit(b) || a.id.localeCompare(b.id))[0];
    if (!shop) continue;
    let id = `${townId}-${kind}-1`;
    for (let n = 2; markets[id] || start.markets[id]; n++) id = `${townId}-${kind}-${n}`;
    const { [shop.id]: _old, ...others } = markets;
    for (const key of Object.keys(markets)) if (!others[key]) delete markets[key];
    const { handled: _h, wageLevel: _w, setPrice: _p, ...kept } = shop;
    markets[id] = { ...kept, id, kind, price: shop.basePrice, stock: 0, regulars: 0, profitHistory: [], ...(kind === 'builder' ? { material: 'stone' as const } : {}) };
    // The gangs and officers who called on the shop call on what it is now.
    for (const gangId of Object.keys(gangs)) {
      const { [shop.id]: racket, ...rackets } = gangs[gangId].rackets;
      if (racket) gangs[gangId] = { ...gangs[gangId], rackets: { ...rackets, [id]: racket } };
    }
    for (const officerId of Object.keys(officers)) {
      const { [shop.id]: beat, ...beats } = officers[officerId].beats;
      if (beat) officers[officerId] = { ...officers[officerId], beats: { ...beats, [id]: beat } };
    }
    events.push({ type: 'changed-trade', day, marketId: id, ownerId: shop.ownerId, formerId: shop.id });
  }

  // A building that emptied today stands empty until tomorrow at least.
  const used = new Set([...Object.values(markets), ...Object.values(start.markets)].map((m) => m.buildingId));
  // Empty storefronts, farms and warehouses, waiting for someone to take them on.
  const emptyStorefronts = towns.flatMap((t) => buildingsInWorld(t, built)).filter((b) => b.kind !== 'home' && b.kind !== 'arena' && b.kind !== 'council' && b.kind !== 'municipal' && !used.has(b.id));
  /**
   * Whether an empty storefront in a town opens as a luxury store: the town
   * has fewer than its kind of town should, or those it has are all doing so
   * well that someone wants a share.
   */
  const wantsLuxury = (townId: string) => {
    const here = Object.values(markets).filter((m) => m.kind === 'luxury' && townOfBuilding(m.buildingId) === townId);
    if (here.length < LUXURY_RULES.storesPerTown[TOWNS[townId].type]) return true;
    return here.length > 0 && here.every((m) => averageProfit(m) >= hiringLine() * LUXURY_RULES.competitorAtProfitMultiple);
  };
  /**
   * Whether an empty storefront in a county opens as a media company: the
   * county has none, and enough people with names too bad to be hired to
   * keep one busy; or those it has are all doing very well.
   */
  const wantsMedia = (county: string) => {
    const here = Object.values(markets).filter((m) => m.kind === 'media' && countyOf(townOfBuilding(m.buildingId)) === county);
    if (here.length > 0) return here.every((m) => averageProfit(m) >= hiringLine() * MEDIA_RULES.competitorAtProfitMultiple);
    const customers = Object.values(people).filter((p) => wantsCleaning(p) && countyOf(p.townId) === county).length;
    // An election on the way is business enough: candidates want adverts (electionAds.ts).
    const voteSoon = Array.from({ length: ELECTION_AD_RULES.opensBeforeVoteDays }, (_, i) => electionsOn(day + i, towns)).some((v) => v.federal || v.towns.some((t) => countyOf(t) === county));
    return voteSoon || customers >= MEDIA_RULES.customersToOpen;
  };
  /**
   * Which of the new chains' businesses (or a food shop, undefined) an empty storefront opens as (2026-12-10): of the kinds
   * that can open here, one picked at random, weighted by its industry's share of people's spending (food counts its needs
   * as well) over the number of that kind already in the town plus one, so each industry gets storefronts in step with its
   * customers. A food shop is in the draw whenever it could open.
   */
  const pickNewChain = (townId: string): ChainKind | undefined => {
    const here = (kind: string) => Object.values(markets).filter((m) => m.kind === kind && townOfBuilding(m.buildingId) === townId).length;
    const options: { item: ChainKind | 'shop'; weight: number }[] = [];
    if (canOpenHere('shop', townId, markets)) options.push({ item: 'shop', weight: FOOD_STOREFRONT_WEIGHT / (here('shop') + 1) });
    const savings = savingsIn(townId);
    for (const kind of STOREFRONT_CHAIN_KINDS) {
      if (!canOpenHere(kind, townId, markets)) continue;
      // (A café, tavern or other till needs enough customers living in the town, 2026-12-23.)
      if (storefrontIndustryOf(kind)!.link.area === 'town' && !customersFor(kind, townId, savings, markets, trade.prices)) continue;
      const industry = storefrontIndustryOf(kind)!.industry.id;
      options.push({ item: kind, weight: SPENDING_RULES.wantsSplitPercent[industry] / (here(kind) + 1) });
    }
    const picked = pickWeighted(options, roll);
    return picked === 'shop' || !picked ? undefined : picked;
  };
  for (const storefront of emptyStorefronts) {
    if (roll() * 100 >= BUSINESS_RULES.openChancePercent) continue;
    // A farm, warehouse, depot, mine or factory opens only with a working link below it and room beside it (see openingRules.ts, 2026-12-10).
    const chainKind = businessKindFor(storefront.kind);
    // (On land someone cleared for it, one opens where its crop, or its mine, is still needed.)
    const cleared = readWoodBuildingId(storefront.id) ? landNeeded(storefront.townId, markets) : null;
    if (chainKind && cleared?.use !== chainKind && !canOpenHere(chainKind, storefront.townId, markets)) continue;
    // A kind that failed in this town lately is passed over: the storefront goes to the next kind on the list (2026-12-10).
    // Links in a supply chain never wait (the user, 2026-12-10): a broken link should be mended as soon as someone can.
    const fresh = (kind: BusinessKind) => isChainKind(kind) || !coolingOff(storefront.townId, kind);
    const [low, high] = newShopPrices(storefront.townId);
    const rolled = low + Math.min(high - low, Math.floor(roll() * (high - low + 1)));
    const basePrice = storefront.kind === 'warehouse' || storefront.kind === 'depot' ? middlemanPrice([low, high]) : rolled;
    const cost = openingCost(basePrice);
    // (Whoever paid to clear the land may work it themselves, if they can.)
    const landowner = cleared ? landowners[storefront.id]?.ownerId : undefined;
    const ownerId = landowner && people[landowner] && !isPlayer(landowner) && canOpenShop(withSavings(landowner), cost, day) ? landowner : someoneToTakeOn(cost, storefront.townId);
    // A builder firm, in a suburb or city of a county with none, or whose every firm is booked up.
    const county = countyOf(storefront.townId);
    const builderFirm =
      storefront.kind === 'storefront' &&
      fresh('builder') &&
      TOWNS[storefront.townId].type !== 'rural' &&
      // (It needs no brickworks: builders are never held up for bricks, the user, 2026-12-10. See BUILDING_INDUSTRY.)
      wantsBuilder(county);
    // A vet, in a town with none (the user: one in every town).
    const vetClinic = !builderFirm && storefront.kind === 'storefront' && fresh('vet') && !Object.values(markets).some((m) => m.kind === 'vet' && townOfBuilding(m.buildingId) === storefront.townId);
    // Then a kennel and a creature store, in a town with none (the user: one of each in every town if possible).
    const noneHere = (kind: BusinessKind) => fresh(kind) && !Object.values(markets).some((m) => m.kind === kind && townOfBuilding(m.buildingId) === storefront.townId);
    const kennel = !builderFirm && !vetClinic && storefront.kind === 'storefront' && noneHere('kennel');
    // A creature store, in a town with none (one in every town, after those).
    // Or another, while those it has all earn very well (the user, 2026-12-31), though not in every empty storefront.
    const storesHere = Object.values(markets).filter((m) => m.kind === 'creatureStore' && townOfBuilding(m.buildingId) === storefront.townId);
    const competitor =
      storesHere.length > 0 && storesHere.every((m) => averageProfit(m) >= hiringLine() * CREATURE_STORE_RULES.competitorAtProfitMultiple) &&
      storesHere.reduce((sum, m) => sum + m.regulars, 0) / (storesHere.length + 1) >= CREATURE_STORE_RULES.customersPerHand &&
      fresh('creatureStore') && roll() * 100 < CREATURE_STORE_RULES.competitorOpensPercent;
    const creatureStore = !builderFirm && !vetClinic && !kennel && storefront.kind === 'storefront' && (noneHere('creatureStore') || competitor);
    const creatureOwners = () => Object.values(people).filter((p) => p.townId === storefront.townId && (p.creatures?.length ?? 0) > 0).length;
    // A training company, in a town with enough creature owners and none in reach (2026-12-31).
    const trainer =
      !builderFirm && !vetClinic && !kennel && !creatureStore && storefront.kind === 'storefront' && fresh('trainer') &&
      !openTrainers(markets).some((id) => [storefront.townId, ...nearestTowns(storefront.townId, Object.keys(TOWNS)).slice(0, KENNEL_RULES.nearbyTowns)].includes(townOfBuilding(markets[id].buildingId))) &&
      creatureOwners() >= TRAINING_RULES.ownersToOpen;
    // A fighting pit, in a town with none and enough creature owners to fill it (not every town gets one).
    const pit =
      !builderFirm && !vetClinic && !kennel && !creatureStore && !trainer && storefront.kind === 'storefront' && noneHere('pit') &&
      creatureOwners() >= PIT_RULES.ownersToOpen;
    const mediaCompany = !builderFirm && !vetClinic && !creatureStore && !kennel && !trainer && !pit && storefront.kind === 'storefront' && fresh('media') && wantsMedia(county);
    // A luxury store needs a working factory making its line in the county (2026-12-10).
    const luxuryLine = lineFor(storefront.townId, Object.values(markets).filter((m) => m.kind === 'luxury'));
    const luxuryStore =
      !builderFirm && !mediaCompany && !trainer && !pit && storefront.kind === 'storefront' && fresh('luxury') && wantsLuxury(storefront.townId) && supplyReady('luxury', storefront.townId, markets, luxuryLine);
    // The clothing, tavern and barber chains (2026-12-10), from the bottom up: a mill, workshop or brewery where its supplier
    // works in the county, then a clothing store, tavern or barber, each where there's room (see openingRules.ts).
    const newChain =
      storefront.kind === 'storefront' && !builderFirm && !vetClinic && !kennel && !creatureStore && !trainer && !pit && !mediaCompany && !luxuryStore
        ? pickNewChain(storefront.townId)
        : undefined;
    const word = builderFirm ? 'builder' : vetClinic ? 'vet' : creatureStore ? 'creature-store' : kennel ? 'kennel' : trainer ? 'trainer' : pit ? 'pit' : mediaCompany ? 'media' : luxuryStore ? 'luxury' : newChain ? newChain : storefront.kind === 'storefront' ? 'shop' : storefront.kind;
    const crop = storefront.kind === 'farm' ? (cleared ? cleared.crop : cropFor(county, markets)) : undefined;
    const plainShop = storefront.kind === 'storefront' && !builderFirm && !vetClinic && !kennel && !creatureStore && !trainer && !pit && !mediaCompany && !luxuryStore && !newChain;
    // A shop only opens where food can reach it from a working depot in its town or warehouse in its county, and where
    // every shop already there is thriving (2026-12-10, see openingRules.ts).
    if (plainShop && (!fresh('shop') || !canOpenHere('shop', storefront.townId, markets))) continue;
    if (!ownerId || !raise(ownerId, cost)) continue;
    const before = people[ownerId];
    const material = industryOf(storefront.townId);
    const idWord = crop && isTreeCompany({ kind: 'farm', crop }) ? 'tree-company' : word;
    let marketId = `${storefront.townId}-${idWord}-1`;
    for (let n = 2; markets[marketId]; n++) marketId = `${storefront.townId}-${idWord}-${n}`;
    // A new farm, warehouse or depot starts with its opening money in the till and an empty store; a shop spends some on its first stock.
    markets[marketId] =
      storefront.kind === 'farm'
        ? { ...createFarm(marketId, ownerId, basePrice, storefront.id), cash: cost, ...withCrop(crop) }
        : storefront.kind === 'warehouse'
          ? { ...createDistributor(marketId, ownerId, basePrice, storefront.id), cash: cost }
          : storefront.kind === 'depot'
            ? { ...createDepot(marketId, ownerId, basePrice, storefront.id), cash: cost }
            : storefront.kind === 'mine' && material
              ? { ...createMine(marketId, ownerId, basePrice, storefront.id, material), cash: cost }
              : storefront.kind === 'factory' && material
                ? { ...createFactory(marketId, ownerId, basePrice, storefront.id, material), cash: cost }
                : builderFirm
                  ? { ...createBuilder(marketId, ownerId, basePrice, storefront.id), cash: cost }
                  : vetClinic
                  ? { ...createVet(marketId, ownerId, basePrice, storefront.id), cash: cost }
                  : creatureStore
                  ? { ...createCreatureStore(marketId, ownerId, basePrice, storefront.id), cash: cost }
                  : kennel
                  ? { ...createKennel(marketId, ownerId, basePrice, storefront.id), cash: cost }
                  : trainer
                  ? { ...createTrainer(marketId, ownerId, basePrice, storefront.id), cash: cost }
                  : pit
                  ? { ...createPit(marketId, ownerId, basePrice, storefront.id), cash: cost }
                  : mediaCompany
                  ? { ...createMedia(marketId, ownerId, basePrice, storefront.id), cash: cost }
                  : luxuryStore
                  ? {
                      ...createFoodMarket(marketId, ownerId, basePrice, storefront.id, 'luxury'),
                      price: luxuryPrice(basePrice),
                      stock: 0,
                      cash: cost,
                      material: luxuryLine,
                    }
                  : newChain
                  ? { ...createFoodMarket(marketId, ownerId, basePrice, storefront.id, newChain), stock: 0, cash: cost }
                  : openShop(marketId, ownerId, basePrice, storefront.id);
    // The stock a new shop starts with, bought from outside the world, is paid to the town's council.
    const outside = cost - markets[marketId].cash;
    const townCouncil = storefront.townId;
    start.councils[townCouncil] = { ...(start.councils[townCouncil] ?? createCouncil()), treasury: (start.councils[townCouncil]?.treasury ?? 0) + outside };
    takeOn(ownerId, storefront.id, cost);
    events.push({ type: 'shop-opened', day, marketId, ownerId, cost, formerRole: before.role });
  }
  return { people, markets, gangs, officers, events, forgiven, failedLately };
}

/**
 * Drops every gang's rackets on shops that are no longer in the world. A gang's collection is worked out from its own copy of
 * the gangs, so a shop that closed the same day could otherwise keep its racket, even if another shop reopened under its id (2026-12-08).
 */
function withoutGoneRackets(gangs: Record<string, GangState>, markets: Record<string, FoodMarketState>, closedToday: ReadonlySet<string>): Record<string, GangState> {
  return Object.fromEntries(
    Object.entries(gangs).map(([id, g]) => [id, { ...g, rackets: Object.fromEntries(Object.entries(g.rackets).filter(([m]) => markets[m] && !closedToday.has(m))) }] as const),
  );
}

/** A new world's spending: a day's food money from everyone, as if they'd shopped the day before. */
/**
 * The world with every town on the map: any it doesn't have yet are
 * generated from its seed and added, with their people, shops, police,
 * councils and gangs. Nobody already there changes. (For saves from before
 * the world board, and for worlds when towns are added to the map.)
 */
export function withEveryTown(world: WorldState): WorldState {
  const missing = Object.keys(TOWNS)
    .filter((t) => !world.towns.includes(t))
    .sort();
  if (missing.length === 0) return world;
  const known = [...Object.entries(world.people), ...Object.entries(world.departed)];
  const added = generateWorld(world.rngSeed, null, missing, {
    names: known.map(([, p]) => p.name),
    ids: known.map(([id]) => id),
    gangNames: Object.values(world.gangs).map((g) => g.name),
  });
  return {
    ...world,
    towns: [...world.towns, ...missing].sort(),
    people: { ...world.people, ...added.people },
    markets: { ...world.markets, ...added.markets },
    gangs: { ...world.gangs, ...added.gangs },
    officers: { ...world.officers, ...added.officers },
    politicians: { ...world.politicians, ...added.politicians },
    councils: { ...(world.councils ?? {}), ...Object.fromEntries(missing.map((t) => [t, createCouncil()])) },
    property: world.property ?? {},
    banks: { ...(world.banks ?? {}), ...Object.fromEntries(Object.values(added.markets).flatMap((m) => (m.kind === 'bank' ? [[m.id, createVault()]] : []))) },
    spending: { ...world.spending, ...startingSpending(added.people) },
  };
}

/**
 * The world with a bank in every suburb and city that has room for one
 * (for saves from before the banks): in an empty storefront, run by the
 * richest jobless person in town, who moves in upstairs. A town with no
 * empty storefront, or nobody to run it, uses the nearest bank.
 */
export function withBanks(world: WorldState): WorldState {
  const markets = { ...world.markets };
  const people = { ...world.people };
  const banks = { ...(world.banks ?? {}) };
  const used = new Set(Object.values(markets).map((m) => m.buildingId));
  for (const townId of world.towns) {
    if (TOWNS[townId].type === 'rural' || Object.values(markets).some((m) => m.kind === 'bank' && townOfBuilding(m.buildingId) === townId)) continue;
    const storefront = buildingsIn(townId)
      .filter((b) => b.kind === 'storefront' && !used.has(b.id))
      .at(-1);
    const ownerId = Object.keys(people)
      .filter((id) => people[id].townId === townId && people[id].role === 'unemployed' && people[id].jailedUntil === null)
      .sort((a, b) => people[b].bank - people[a].bank || a.localeCompare(b))[0];
    if (!storefront || !ownerId) continue;
    const [low, high] = newShopPrices(townId);
    const bank = createFoodMarket(`${townId}-bank-1`, ownerId, middlemanPrice([low, high]), storefront.id, 'bank');
    markets[bank.id] = { ...bank, stock: 0, cash: 0 };
    banks[bank.id] = createVault();
    people[ownerId] = { ...people[ownerId], role: 'shop-owner', homeId: storefront.id, homeless: false };
    used.add(storefront.id);
  }
  return { ...world, markets, people, banks };
}

/**
 * The world without these towns: everyone who lived there, their shops,
 * gangs based there, and any news about them are gone. Anyone left behind
 * who worked for, belonged with or dealt with them carries on without
 * them. (For saves made with towns that are no longer on the map.)
 */
export function withoutTowns(world: WorldState, gone: readonly string[]): WorldState {
  const goneTowns = new Set(gone);
  if (!world.towns.some((t) => goneTowns.has(t))) return world;
  const townOfId = (buildingId: string) => buildingId.split('/')[0];
  // Everyone who belonged there goes; anyone else who lived there (say, in a gang's house) loses that home.
  const people = Object.fromEntries(
    Object.entries(world.people)
      .filter(([, p]) => !goneTowns.has(p.townId))
      .map(([id, p]) => [id, p.homeId && goneTowns.has(townOfId(p.homeId)) ? { ...p, homeId: null, homeless: true } : p]),
  );
  const markets = Object.fromEntries(
    Object.entries(world.markets)
      .filter(([, m]) => !goneTowns.has(townOfId(m.buildingId)) && people[m.ownerId])
      .map(([id, m]) => [id, { ...m, workers: m.workers.filter((w) => people[w.personId]) }]),
  );
  // Creatures boarding at a kennel that went with its town: as when a kennel closes, an NPC lets them go and the player's
  // are held for them (at no kennel) until one opens; the day's own rules find them a new kennel tomorrow.
  for (const [id, p] of Object.entries(people)) {
    if (!p.kennel || p.kennel.at === null || markets[p.kennel.at]?.kind === 'kennel') continue;
    const { kennel, ...without } = p;
    people[id] = isPlayer(id) ? { ...p, kennel: { ...kennel, at: null } } : without;
  }
  // An owner whose only business was in a town that's gone is no longer a business owner (2026-12-08).
  for (const m of Object.values(world.markets)) {
    if (!goneTowns.has(townOfId(m.buildingId)) || !people[m.ownerId]) continue;
    const stillOwns = Object.values(markets).some((other) => other.ownerId === m.ownerId);
    if (!stillOwns && people[m.ownerId].role === 'shop-owner') people[m.ownerId] = { ...people[m.ownerId], role: 'unemployed' };
  }
  const gangs: Record<string, GangState> = {};
  for (const [id, gang] of Object.entries(world.gangs)) {
    const memberIds = gang.memberIds.filter((m) => people[m]);
    if (memberIds.length === 0 || (gang.homeId && goneTowns.has(townOfId(gang.homeId)))) {
      for (const m of memberIds) people[m] = { ...people[m], role: 'unemployed' };
      continue;
    }
    gangs[id] = {
      ...gang,
      memberIds,
      lastProvided: Object.fromEntries(Object.entries(gang.lastProvided).filter(([m]) => people[m])),
      rackets: Object.fromEntries(Object.entries(gang.rackets).filter(([m]) => markets[m])),
    };
  }
  // Councils and property in towns that are gone go too, as do homes whose owners are gone.
  const councils = Object.fromEntries(
    Object.entries(world.councils ?? {})
      .filter(([t]) => !goneTowns.has(t))
      .map(([t, c]) => [t, { ...c, staff: c.staff.filter((w) => people[w.personId]) }]),
  );
  // Banks in towns that are gone go too, with their accounts (their coins with them); loans from them are written off.
  const banks = Object.fromEntries(Object.entries(world.banks ?? {}).filter(([id]) => markets[id]));
  const property = Object.fromEntries(
    Object.entries(world.property ?? {})
      .filter(([b, p]) => !goneTowns.has(townOfId(b)) && (people[p.ownerId] || banks[p.ownerId]))
      .map(([b, p]) => [b, p.lenderId && !banks[p.lenderId] ? { ownerId: p.ownerId, owed: 0, payment: p.payment, missed: 0 } : p]),
  );
  // Workers at shops that are gone are out of work.
  const working = new Set([
    ...Object.values(markets).flatMap((m) => m.workers.map((w) => w.personId)),
    ...Object.values(councils).flatMap((c) => c.staff.map((w) => w.personId)),
    ...Object.values(world.shipping ?? {}).flatMap((h) => h.staff.map((w) => w.personId)),
  ]);
  for (const [id, p] of Object.entries(people)) if (p.role === 'worker' && !working.has(id)) people[id] = { ...p, role: 'unemployed' };
  // Ports and railroads in towns that are gone go too; a hub whose owner has gone is left to its town's council (2026-12-08).
  const shipping = Object.fromEntries(
    Object.entries(world.shipping ?? {})
      .filter(([, h]) => !goneTowns.has(h.townId))
      .map(([id, h]) => [id, { ...h, ownerId: h.ownerId !== null && people[h.ownerId] ? h.ownerId : null, staff: h.staff.filter((w) => people[w.personId]) }]),
  );
  const officers = Object.fromEntries(
    Object.entries(world.officers)
      .filter(([id]) => people[id])
      .map(([id, o]) => [id, { ...o, beats: Object.fromEntries(Object.entries(o.beats).filter(([m]) => markets[m])) }]),
  );
  const politicians = Object.fromEntries(
    Object.entries(world.politicians)
      .filter(([id]) => people[id])
      .map(([id, p]) => [id, { ...p, offers: Object.fromEntries(Object.entries(p.offers).filter(([m]) => markets[m])) }]),
  );
  // News that mentions anyone or anything that's gone goes too.
  const goneIds = new Set([
    ...gone,
    ...Object.keys(world.people).filter((id) => !people[id]),
    ...Object.keys(world.markets).filter((id) => !markets[id]),
    ...Object.keys(world.gangs).filter((id) => !gangs[id]),
  ]);
  const mentionsGone = (event: WorldEvent) =>
    Object.values(event).some((v) => (typeof v === 'string' && goneIds.has(v)) || (Array.isArray(v) && v.some((x) => goneIds.has(x))));
  const relationships = pruneGone(world.relationships ?? {}, (id) => people[id] !== undefined);
  return {
    ...world,
    towns: world.towns.filter((t) => !goneTowns.has(t)),
    people,
    ...(world.shipping ? { shipping } : {}),
    councils,
    property,
    banks,
    markets,
    gangs,
    officers,
    politicians,
    spending: Object.fromEntries(Object.entries(world.spending).filter(([t]) => !goneTowns.has(t))),
    departed: Object.fromEntries(Object.entries(world.departed).filter(([, d]) => !goneTowns.has(d.townId))),
    ...(world.built ? { built: Object.fromEntries(Object.entries(world.built).filter(([b]) => !goneTowns.has(townOfId(b)))) } : {}),
    // A site or repair whose builder firm is gone waits for another one (the day's rules hand it out again).
    ...(world.sites
      ? {
          sites: Object.fromEntries(
            Object.entries(world.sites)
              .filter(([b, site]) => !goneTowns.has(townOfId(b)) && people[site.developerId])
              .map(([b, site]) => [b, site.builderId && !markets[site.builderId] ? { ...site, builderId: null } : site]),
          ),
        }
      : {}),
    ...(world.repairs
      ? {
          repairs: Object.fromEntries(
            Object.entries(world.repairs)
              .filter(([id]) => markets[id])
              .map(([id, job]) => [id, job.builderId && !markets[job.builderId] ? { ...job, builderId: null } : job]),
          ),
        }
      : {}),
    relationships,
    ...(world.reasons ? { reasons: liveReasons(world.reasons, relationships) } : {}),
    events: world.events.filter((e) => !mentionsGone(e)),
  };
}

/** Each town's first day of food money: what its people will spend on food, as far as their money goes. */
export function startingSpending(people: Readonly<Record<string, PersonState>>): Record<string, number> {
  const spending: Record<string, number> = {};
  for (const person of Object.values(people)) {
    spending[person.townId] = (spending[person.townId] ?? 0) + spendToday(person, person.bank);
  }
  return spending;
}

/**
 * How much of each town's spending goes to each of its shops today, by
 * market id: shared by appeal (price and staff), in whole coins. Wrecked
 * shops get nothing.
 */
export function shareSpending(
  markets: Readonly<Record<string, FoodMarketState>>,
  spending: Readonly<Record<string, number>>,
  campaigns: Readonly<Record<string, AdCampaign>> = {},
  day = 0,
): Record<string, number> {
  const budgets: Record<string, number> = {};
  const byTown = new Map<string, FoodMarketState[]>();
  for (const market of Object.values(markets)) {
    if (isShut(market) || market.kind !== 'shop') continue;
    const town = townOfBuilding(market.buildingId);
    byTown.set(town, [...(byTown.get(town) ?? []), market]);
  }
  for (const [town, shops] of byTown) {
    // A shop running an advertising campaign is more appealing (see advertisingSimulation.ts).
    const draw = (m: FoodMarketState) => appeal(m) * campaignBoost(m.id, campaigns, day);
    const total = shops.reduce((sum, m) => sum + draw(m), 0);
    for (const shop of shops) budgets[shop.id] = Math.floor(((spending[town] ?? 0) * draw(shop)) / total);
  }
  return budgets;
}

/**
 * The officer for a market: the one already watching it, or else the one
 * who polices its town (lives there), or else the first officer free.
 */
function officerFor(
  market: FoodMarketState,
  officers: Readonly<Record<string, OfficerState>>,
  people: Readonly<Record<string, PersonState>>,
): string | null {
  const ids = Object.keys(officers).sort();
  const town = buildingById(market.buildingId).townId;
  return ids.find((id) => officers[id].beats[market.id]) ?? ids.find((id) => townOf(people[id]) === town) ?? ids[0] ?? null;
}

/**
 * An officer who saw a gang's robbery or wrecking steps in. One the gang
 * is paying looks away; otherwise the more honest the
 * officer, the likelier an arrest. Someone from the gang (not in the cells,
 * in a save from before nobody went there) is arrested and fined, paying
 * what they have if it's less, and goes back to the gang with a worse name.
 */
function investigate(
  crime: ProtectionEvent,
  world: {
    people: Record<string, PersonState>;
    gangs: Record<string, GangState>;
    officers: Record<string, OfficerState>;
    markets: Record<string, FoodMarketState>;
  },
  day: number,
  roll: () => number,
  seenToday?: Readonly<Record<string, string>>,
): { people: Record<string, PersonState>; event: InvestigationEvent | null; finePaid: number } {
  const market = world.markets[crime.marketId];
  const gang = world.gangs[crime.gangId];
  if (!market || !gang) return { people: world.people, event: null, finePaid: 0 };
  const free = gang.memberIds.filter((id) => !isJailed(world.people[id]));
  // Every crime makes its suspects notorious, seen or not (the user's call, 2026-12-05: gangs make a name for themselves, and use the media companies sooner).
  const talked: Record<string, PersonState> = { ...world.people };
  for (const id of free) talked[id] = addNotoriety(talked[id], JUSTICE_RULES.notorietyForCrime);
  const townId = townOfBuilding(market.buildingId);
  const businesses = Object.values(world.markets).filter((m) => townOfBuilding(m.buildingId) === townId).length;
  const officerId = witnessTo(world, { marketId: market.id, townId, businesses }, day, seenToday);
  if (!officerId) return { people: talked, event: null, finePaid: 0 };
  const officer = world.people[officerId];
  const paid = world.officers[officerId].beats[market.id]?.bribe?.payerId === gang.id;
  const base = {
    type: 'investigation' as const,
    day,
    marketId: market.id,
    ownerId: market.ownerId,
    officerId,
    officerName: knownAs(officer),
    gangId: gang.id,
    gangName: gang.name,
    crime: crime.punishment === 'wrecked' ? ('wrecking' as const) : ('robbery' as const),
  };
  // (They know who they saw: it's one of those who came.)
  const came = free.filter((id) => crime.collectorIds.includes(id));
  const suspects = came.length > 0 ? came : free;
  const caught = suspects.length > 0 && roll() < arrestChance(officer.traits, paid);
  if (!caught) {
    const event: InvestigationEvent = { ...base, arrestedId: null, paidToLookAway: paid, fine: 0, jailed: false };
    return { people: talked, event, finePaid: 0 };
  }
  const arrestedId = suspects[Math.min(suspects.length - 1, Math.floor(roll() * suspects.length))];
  const sentenced = sentence(talked[arrestedId]);
  const people = { ...talked, [arrestedId]: sentenced.person };
  const event: InvestigationEvent = { ...base, arrestedId, paidToLookAway: false, fine: sentenced.paid, jailed: false };
  return { people, event, finePaid: sentenced.paid };
}

/** Makes one record hold exactly what another does. */
function replaceAll<T>(record: Record<string, T>, by: Readonly<Record<string, T>>): void {
  for (const key of Object.keys(record)) if (!(key in by)) delete record[key];
  Object.assign(record, by);
}

/** The town someone belongs to (even if they've lost their home). */
function townOf(person: PersonState): string {
  return person.townId;
}

/**
 * The gangs as packs. Nobody pays to live, but everyone must provide: the
 * member who has gone longest without doing the pack's work (collecting
 * money, or punishing a refusal) past the limit is killed, one a day per
 * gang, and the gang takes whatever they had. If nobody in a gang has provided for that
 * long, it isn't one bad apple but a gang with nothing to hunt, and it
 * falls apart instead: its members split the kitty and go back to
 * ordinary life, with no free bed. Records of members who've gone are tidied away.
 */
function runPack(
  startPeople: Record<string, PersonState>,
  startGangs: Record<string, GangState>,
  day: number,
  holders: ReadonlySet<string>,
  markets: Readonly<Record<string, FoodMarketState>>,
  relationships: Relationships,
): {
  people: Record<string, PersonState>;
  gangs: Record<string, GangState>;
  events: WorldEvent[];
  /** Bosses the members have killed: still among the people, for endDay to pass on what they owned. */
  killed: { id: string; gangId: string }[];
  leftover: { townId: string | null; coins: number }[];
} {
  const people = { ...startPeople };
  const gangs = { ...startGangs };
  const events: WorldEvent[] = [];
  const killed: { id: string; gangId: string }[] = [];
  // Kitties nobody can claim go to their gang's town's council (money is moved, not lost).
  const leftover: { townId: string | null; coins: number }[] = [];
  for (const gangId of Object.keys(gangs).sort()) {
    let gang = gangs[gangId];
    if (gang.memberIds.length === 0) {
      // Everyone's gone (to the cells, say): the gang is no more, and nobody is left to claim its kitty.
      delete gangs[gangId];
      if (gang.bank > 0) leftover.push({ townId: gang.homeId ? townOfBuilding(gang.homeId) : null, coins: gang.bank });
      continue;
    }
    const lastProvided = Object.fromEntries(
      Object.entries(gang.lastProvided)
        .filter(([id]) => gang.memberIds.includes(id))
        .map(([id, provided]) => [id, holders.has(id) ? day : provided]),
    );
    gang = { ...gang, lastProvided };
    let idle = slackers(gang, day);
    // The player isn't killed for not providing: they're thrown out (if anyone's left who provides).
    if (idle.some(isPlayer) && idle.length < gang.memberIds.length) {
      const { [PLAYER_ID]: _out, ...rest } = gang.lastProvided;
      gang = { ...gang, memberIds: gang.memberIds.filter((m) => !isPlayer(m)), lastProvided: rest };
      const player = people[PLAYER_ID];
      const sleptThere = gang.homeId !== null && player.homeId === gang.homeId;
      people[PLAYER_ID] = { ...player, role: 'unemployed', ...(sleptThere ? { homeId: null, homeless: true } : {}) };
      events.push({ type: 'kicked-out', day, marketId: null, ownerId: PLAYER_ID, gangId, gangName: gang.name });
      idle = idle.filter((m) => !isPlayer(m));
    }
    if (gang.memberIds.length > 0 && idle.length === gang.memberIds.length) {
      // They split what's left in the kitty; the leader keeps the odd coins.
      const each = Math.floor(gang.bank / gang.memberIds.length);
      const odd = gang.bank - each * gang.memberIds.length;
      gang.memberIds.forEach((id, i) => {
        people[id] = { ...people[id], role: 'unemployed', bank: people[id].bank + each + (i === 0 ? odd : 0) };
      });
      delete gangs[gangId];
      events.push({ type: 'gang-disbanded', day, marketId: null, ownerId: gang.memberIds[0], gangId, gangName: gang.name, memberIds: gang.memberIds });
      continue;
    }
    // The members overthrow a leader they've come to hate: they kill them, as they would a member who doesn't provide.
    const leaderBefore = gang.leaderId ?? null;
    // They judge the leader once a week, by what the gang brings in (the kitty itself is shared out every day) and its size.
    const judged = day % LEADER_RULES.judgeEveryDays === 0 ? { bank: (gang.recentShare ?? 0) * gang.memberIds.length, members: gang.memberIds.length } : null;
    const mood = clampMood((gang.leaderMood ?? 0) + (judged && gang.lastJudged ? moodChange(gang.lastJudged, judged) : 0));
    if (judged) gang = { ...gang, lastJudged: judged };
    const overthrown = leaderBefore !== null && mood <= -LEADER_RULES.moodLimit && gang.memberIds.includes(leaderBefore) && gang.memberIds.length > 1;
    gang = { ...gang, leaderMood: mood };
    // Members who haven't brought money in for a month are thrown out, as the player is, and go back to being unemployed (2026-12-07: nobody is in a gang for life). Jailed members can't provide, so they stay.
    const outcasts = idle.filter((m) => !isPlayer(m) && people[m] !== undefined && !isJailed(people[m]) && gang.memberIds.includes(m));
    if (outcasts.length > 0 && outcasts.length < gang.memberIds.length) {
      const gangHome = gang.homeId;
      const remaining = { ...gang.lastProvided };
      for (const id of outcasts) delete remaining[id];
      gang = { ...gang, memberIds: gang.memberIds.filter((m) => !outcasts.includes(m)), lastProvided: remaining };
      for (const id of outcasts) {
        const sleptThere = gangHome !== null && people[id].homeId === gangHome;
        people[id] = { ...people[id], role: 'unemployed', ...(sleptThere ? { homeId: null, homeless: true } : {}) };
        events.push({ type: 'kicked-out', day, marketId: null, ownerId: id, gangId, gangName: gang.name });
      }
    }
    // Coups (gangElections.ts): once the members have cooled on the boss, a bold one may make a grab for the job. The player,
    // brought down by anyone, is robbed and thrown out rather than killed.
    const sceneNow = (): GangScene => ({ gang, people, markets, relationships });
    const roll = politicsRoll(gangId, day);
    const bossStays = leaderBefore !== null && gang.memberIds.includes(leaderBefore) && people[leaderBefore] !== undefined;
    const plotter = bossStays && !overthrown ? plotterTonight(sceneNow(), roll) : null;
    const toppled = plotter !== null && coupSucceeds(sceneNow(), plotter);
    const ousted = leaderBefore !== null && isPlayer(leaderBefore) && (overthrown || toppled);
    // (An uprising against the player is led by whoever is strongest.)
    const usurper = toppled ? plotter : ousted ? electLeader(gang.memberIds.filter((m) => m !== leaderBefore), people, markets) : null;
    if (plotter !== null || ousted) {
      const loser = ousted || toppled ? leaderBefore! : plotter!;
      // (An NPC boss is killed below, and the gang takes what they had then.)
      const taken = ousted || !toppled ? throwOut(gang, people[loser], loser) : null;
      if (taken) {
        gang = taken.gang;
        people[loser] = taken.person;
      }
      events.push({ type: 'gang-coup', day, marketId: null, ownerId: usurper ?? plotter!, bossId: leaderBefore!, gangId, gangName: gang.name, won: usurper !== null, robbed: taken ? taken.robbed : Math.max(0, people[loser].bank) });
    }
    // (Idle members are no longer killed, 2026-12-07: only a toppled leader.)
    const victim = (overthrown || toppled) && !ousted ? leaderBefore : null;
    if (victim !== null) {
      killed.push({ id: victim, gangId });
      // The pack takes whatever they had; their creatures go to another member.
      const takings = people[victim].bank;
      const survivors = gang.memberIds.filter((m) => m !== victim);
      const inherited = passOnCreatures(people, people[victim], survivors);
      Object.assign(people, inherited.people);
      const { creatures: _passedOn, ...emptyHanded } = people[victim];
      people[victim] = { ...emptyHanded, bank: 0 };
      const { [victim]: _gone, ...rest } = gang.lastProvided;
      gang = { ...gang, bank: gang.bank + takings, memberIds: survivors, lastProvided: rest };
      events.push({ type: 'killed', day, marketId: null, ownerId: victim, gangId, gangName: gang.name, ...(inherited.heirId ? { heirId: inherited.heirId } : {}), overthrown: true });
    }
    // The leader stays until they're toppled, voted out, or gone. A gang without one votes at once; one with a boss votes every
    // 50 days (gangElections.ts). A new boss starts with a fresh mood.
    const stays = leaderBefore !== null && gang.memberIds.includes(leaderBefore);
    let elected: string | null = stays ? leaderBefore : usurper;
    let voted = false;
    if (elected === null) {
      elected = holdGangVote({ ...sceneNow(), gang: { ...gang, leaderId: null } }, roll).winner ?? electLeader(gang.memberIds, people, markets);
    } else if (stays && nextGangVote(gangId, day) === day) {
      const vote = holdGangVote(sceneNow(), roll);
      if (vote.winner !== null && vote.tally.length > 1) {
        voted = true;
        elected = vote.winner;
        events.push({ type: 'gang-vote', day, marketId: null, ownerId: vote.winner, gangId, gangName: gang.name, previousId: leaderBefore!, tally: vote.tally, leaned: vote.leaned });
      }
    }
    // A campaign ends with the vote, or when the player is no longer in the gang.
    if (gang.campaign && (!stays || nextGangVote(gangId, day) === day || !gang.memberIds.includes(PLAYER_ID))) {
      const { campaign: _over, ...rest } = gang;
      gang = rest;
    }
    if (elected !== null && elected !== leaderBefore && !voted && usurper === null) {
      events.push({ type: 'gang-leader', day, marketId: null, ownerId: elected, gangId, gangName: gang.name, previousId: leaderBefore, reason: overthrown ? 'overthrown' : 'elected' });
    }
    gang = { ...gang, leaderId: elected, leaderMood: elected === leaderBefore ? mood : 0 };
    gangs[gangId] = gang;
  }
  return { people, gangs, events, killed, leftover };
}

/**
 * Careers, once a day. Gangs share out what they've taken. Struggling
 * people sometimes stop to rethink, and those who turn to crime join a
 * gang that will have them (one in their own town first, then the
 * best-paying), or, if none will, band together with others from their
 * town as a new gang. Last, gangs with spare hands claim the most
 * profitable shops in their own town nobody is squeezing yet.
 */
function runCareers(
  startPeople: Record<string, PersonState>,
  startGangs: Record<string, GangState>,
  markets: Record<string, FoodMarketState>,
  day: number,
  roll: () => number,
  towns: readonly string[] = [],
  creatureRoll: () => number = roll,
  /** The living wage in a town today: what a gang has to beat to win recruits (see nextCut). */
  livingWageIn: (townId: string) => number = () => WORK_RULES.minimumWage,
  /** A room's rent in a town today: what a member sleeping in the gang's house saves. */
  roomRentIn: (townId: string) => number = () => 0,
): { people: Record<string, PersonState>; gangs: Record<string, GangState>; events: WorldEvent[]; leaving: string[]; quit: string[] } {
  const people = { ...startPeople };
  const gangs = { ...startGangs };
  const events: WorldEvent[] = [];

  // The wage a gang has to beat to win recruits (the user, 2026-12-10): the living wage where it's based. Gangs prey on the
  // lowest earners, paying just enough to beat the least a job pays.
  const wages = GANG_RULES.bidsWithWages ? Object.values(markets).flatMap((m) => m.workers.map((w) => w.wage)) : [];
  const usualPay = wages.length === 0 ? 0 : wages.reduce((a, b) => a + b, 0) / wages.length;
  const baseOf = (gang: GangState) => (gang.homeId ? townOfBuilding(gang.homeId) : (people[gang.memberIds[0]]?.townId ?? towns[0] ?? ''));
  for (const gangId of Object.keys(gangs).sort()) {
    const shared = shareTakings(gangs[gangId]);
    // The gang bids for members (the user, 2026-12-10): its cut moves toward what beats the living wage.
    gangs[gangId] = { ...shared.gang, cutPercent: nextCut(shared.gang, payAimedAt(shared.gang, Math.max(usualPay, livingWageIn(baseOf(shared.gang))))) };
    if (shared.each === 0) continue;
    for (const memberId of shared.gang.memberIds) {
      const extra = memberId === shared.gang.leaderId ? shared.skimmed : 0;
      people[memberId] = { ...people[memberId], bank: people[memberId].bank + shared.each + extra };
    }
  }

  // Members whose share is worse than the least honest work pays may go straight (2026-12-23): they leave with what they have,
  // and look for a job. Someone who sleeps in the gang's house would have rent to pay as well. Those who own a business stay: the gang keeps its hands off it.
  const owners = new Set(Object.values(markets).map((m) => m.ownerId));
  for (const gangId of Object.keys(gangs).sort()) {
    for (const id of [...gangs[gangId].memberIds].sort()) {
      const gang = gangs[gangId];
      if (gang.memberIds.length <= 1 || isPlayer(id) || owners.has(id) || isJailed(people[id])) continue;
      if (roll() * 100 >= CAREER_RULES.goStraightChancePercent) continue;
      const sleptThere = gang.homeId !== null && people[id].homeId === gang.homeId;
      const honest = livingWageIn(baseOf(gang)) - (sleptThere ? roomRentIn(baseOf(gang)) : 0);
      if (pickByScore(scoreGoingStraight(people[id], honest, gang.recentShare ?? 0), roll) !== 'go-straight') continue;
      const { [id]: _left, ...lastProvided } = gang.lastProvided;
      gangs[gangId] = { ...gang, memberIds: gang.memberIds.filter((m) => m !== id), lastProvided };
      people[id] = { ...people[id], role: 'unemployed', ...(sleptThere ? { homeId: null, homeless: true } : {}) };
      events.push({ type: 'left-gang', day, marketId: null, ownerId: id, gangId, gangName: gang.name });
    }
  }

  const turning: string[] = [];
  const leaving: string[] = [];
  // Catching needs a creature store within reach with room in its pens, and room in town for one more catcher.
  const buyingTowns = new Set(
    Object.values(markets)
      .filter((m) => m.kind === 'creatureStore' && !m.wrecked && penRoom(m))
      .map((m) => townOfBuilding(m.buildingId)),
  );
  const reachCache = new Map<string, boolean>();
  const buyerInReach = (town: string): boolean => {
    if (!reachCache.has(town)) reachCache.set(town, [town, ...nearestTowns(town, towns).slice(0, CATCHER_RULES.nearbyTowns)].some((t) => buyingTowns.has(t)));
    return reachCache.get(town)!;
  };
  // A worker only leaves a job for it when a creature store within reach is short of stock.
  const shortTowns = new Set(
    Object.values(markets)
      .filter((m) => m.kind === 'creatureStore' && !m.wrecked && (m.pens?.length ?? 0) <= CATCHER_RULES.shortOfStockAtMost)
      .map((m) => townOfBuilding(m.buildingId)),
  );
  const shortCache = new Map<string, boolean>();
  const storeShortInReach = (town: string): boolean => {
    if (!shortCache.has(town)) shortCache.set(town, [town, ...nearestTowns(town, towns).slice(0, CATCHER_RULES.nearbyTowns)].some((t) => shortTowns.has(t)));
    return shortCache.get(town)!;
  };
  const catchersIn = new Map<string, number>();
  for (const p of Object.values(people)) if (p.role === 'catcher') catchersIn.set(p.townId, (catchersIn.get(p.townId) ?? 0) + 1);
  for (const id of Object.keys(people).sort()) {
    if (isPlayer(id) || !isStruggling(people[id]) || roll() * 100 >= CAREER_RULES.rethinkChancePercent) continue;
    const town = people[id].townId;
    const canCatch = buyerInReach(town) && (catchersIn.get(town) ?? 0) < CATCHER_RULES.maxPerTown;
    const choice = pickByScore(scoreCareerChoice(people[id], canCatch), roll);
    if (choice === 'turn-to-crime') turning.push(id);
    if (choice === 'move-town') leaving.push(id);
    if (choice === 'go-catching') {
      people[id] = { ...people[id], role: 'catcher' };
      catchersIn.set(town, (catchersIn.get(town) ?? 0) + 1);
      events.push({ type: 'catcher', day, marketId: null, ownerId: id, townId: town, change: 'started' });
    }
  }

  // A gang's turf is its own town (2026-12-23), so its size follows what the businesses there can bear.
  const turf = new Map<string, Record<string, FoodMarketState>>();
  for (const m of Object.values(markets)) {
    const town = townOfBuilding(m.buildingId);
    if (!turf.has(town)) turf.set(town, {});
    turf.get(town)![m.id] = m;
  }
  const turfOf = (town: string) => turf.get(town) ?? {};
  const unclaimedIn = (town: string) => {
    const claimed = new Set(Object.values(gangs).flatMap((g) => Object.keys(g.rackets)));
    return Object.values(turfOf(town)).filter((m) => !m.wrecked && !claimed.has(m.id) && !isFront(m, gangs)).map(averageProfit);
  };
  const gangTown = (gang: GangState) => (gang.homeId ? buildingById(gang.homeId).townId : null);
  const shareOf = (gang: GangState) => dailyTakings(gang) / (gang.memberIds.length + 1);
  /** The best-paying gang that will take someone on, from `among` the gangs. */
  const gangFor = (among: (gang: GangState) => boolean) =>
    Object.values(gangs)
      .filter((g) => among(g) && willTakeOn(g, unclaimedIn(baseOf(g))))
      .sort((a, b) => shareOf(b) - shareOf(a) || a.id.localeCompare(b.id))[0];
  const join = (id: string, gang: GangState) => {
    wasWorking(id);
    const joined = joinGang(gang, people[id], id, day);
    gangs[gang.id] = joined.gang;
    people[id] = joined.person;
    events.push({ type: 'joined-gang', day, marketId: null, ownerId: id, gangId: gang.id, gangName: gang.name });
  };

  // Now and then, people in work weigh their wage against the gang life:
  // what a gang in their town would share with them (or, if none would
  // take them on, what they'd make by starting one), against the wage.
  // Those tempted walk out only once a gang has them.
  const wageOf = new Map<string, number>();
  for (const market of Object.values(markets)) for (const w of market.workers) wageOf.set(w.personId, w.wage);
  const prospects = new Map<string, number>();
  const prospectIn = (town: string): number => {
    if (!prospects.has(town)) prospects.set(town, crewProspect(turfOf(town), gangs));
    return prospects.get(town)!;
  };
  for (const id of Object.keys(people).sort()) {
    const wage = wageOf.get(id);
    if (people[id].role !== 'worker' || wage === undefined || isJailed(people[id]) || isPlayer(id)) continue;
    if (roll() * 100 >= CAREER_RULES.temptedChancePercent) continue;
    const local = gangFor((g) => gangTown(g) === townOf(people[id]));
    const share = local ? shareForRecruit(local) : prospectIn(townOf(people[id]));
    if (pickByScore(scoreTemptation(people[id], wage, share), roll) === 'turn-to-crime') turning.push(id);
  }
  const quit: string[] = [];
  const wasWorking = (id: string) => {
    if (people[id].role === 'worker') quit.push(id);
  };

  // Catching against a low wage: now and then a worker whose wage is below
  // what a catcher makes walks out to go catching, if a creature store within
  // reach has room and their town has room for another catcher.
  for (const id of Object.keys(people).sort()) {
    const wage = wageOf.get(id);
    if (people[id].role !== 'worker' || wage === undefined || isJailed(people[id]) || isPlayer(id) || turning.includes(id)) continue;
    if (creatureRoll() * 100 >= CAREER_RULES.temptedChancePercent) continue;
    const town = people[id].townId;
    if (!storeShortInReach(town) || (catchersIn.get(town) ?? 0) >= CATCHER_RULES.maxPerTown || catcherEarnings() <= wage) continue;
    wasWorking(id);
    people[id] = { ...people[id], role: 'catcher' };
    catchersIn.set(town, (catchersIn.get(town) ?? 0) + 1);
    events.push({ type: 'catcher', day, marketId: null, ownerId: id, townId: town, change: 'started', quitJob: true });
  }

  // Loyalty is local: people join a gang from their own town if one will
  // have them. If not, they look for others in the same boat (broke
  // neighbours who lean to crime); with enough of them, they start their
  // own gang. Otherwise they wait, unless they have nowhere to sleep, in
  // which case they take a bed with any gang that will have them.
  const byTown = new Map<string, string[]>();
  for (const id of turning) {
    const town = townOf(people[id]);
    byTown.set(town, [...(byTown.get(town) ?? []), id]);
  }
  for (const [town, ids] of [...byTown].sort(([a], [b]) => a.localeCompare(b))) {
    const leftOver: string[] = [];
    for (const id of ids) {
      const local = gangFor((g) => gangTown(g) === town);
      if (local) join(id, local);
      else leftOver.push(id);
    }
    const sameBoat = Object.keys(people)
      .sort()
      .filter((id) => !isPlayer(id) && !leftOver.includes(id) && !leaving.includes(id) && townOf(people[id]) === town && leansToCrime(people[id]));
    const founders = [...leftOver, ...sameBoat];
    // Still too few: they talk round workers in town who would make more with them than at their job (2026-12-23), the most
    // ruthless first, and only as many as a gang needs to start.
    if (leftOver.length > 0 && founders.length < CAREER_RULES.foundersNeeded) {
      const prospect = prospectIn(town);
      const talkedRound = Object.keys(people)
        .filter((id) => !isPlayer(id) && !founders.includes(id) && people[id].role === 'worker' && !isJailed(people[id]) && wageOf.has(id) && townOf(people[id]) === town && leansToGang(people[id], wageOf.get(id)!, prospect))
        .sort((a, b) => people[b].traits.ruthlessness - people[a].traits.ruthlessness || a.localeCompare(b));
      founders.push(...talkedRound.slice(0, CAREER_RULES.foundersNeeded - founders.length));
    }
    if (leftOver.length > 0 && founders.length >= CAREER_RULES.foundersNeeded && unclaimedIn(town).length > 0) {
      const name = newGangName(Object.values(gangs).map((g) => g.name), roll);
      const gang = formGang(name, founders.map((id) => ({ id, person: people[id] })), day);
      if (!gangs[gang.id]) {
        for (const id of gang.memberIds) {
          wasWorking(id);
          people[id] = joinGang({ ...gang, memberIds: [] }, people[id], id, day).person;
        }
        // A new gang elects its leader at once, so no gang is ever leaderless (2026-12-08).
        gangs[gang.id] = { ...gang, leaderId: electLeader(gang.memberIds, people, markets) };
        events.push({
          type: 'gang-formed',
          day,
          marketId: null,
          ownerId: gang.memberIds[0],
          gangId: gang.id,
          gangName: gang.name,
          memberIds: gang.memberIds,
        });
        continue;
      }
    }
    for (const id of leftOver) {
      const elsewhere = people[id].homeless ? gangFor(() => true) : undefined;
      if (elsewhere) join(id, elsewhere);
    }
  }

  // Gangs with enough hands take on more shops, the richest unclaimed first.
  for (const gangId of Object.keys(gangs).sort()) {
    while (racketsFor(gangs[gangId].memberIds.length) > Object.keys(gangs[gangId].rackets).length) {
      const marketId = richestUnclaimedShop(turfOf(baseOf(gangs[gangId])), gangs);
      if (!marketId) break;
      gangs[gangId] = claimShop(gangs[gangId], marketId, day);
      events.push({
        type: 'shop-claimed',
        day,
        marketId,
        ownerId: markets[marketId].ownerId,
        gangId,
        gangName: gangs[gangId].name,
      });
    }
  }
  // Whoever is boss by tonight sets how the gang runs tomorrow (gangBoss.ts).
  for (const gangId of Object.keys(gangs)) gangs[gangId] = underOrders(gangs[gangId], people);
  return { people, gangs, events, leaving, quit };
}

/**
 * The owner looks at how the business has been doing: lets the newest
 * worker go if it keeps losing money and looks like going under, or takes
 * on someone looking for work if it has been doing well.
 */
/**
 * How a shop staffs up and down (2026-12-07): it hires when customers are turned away while it still has food to sell,
 * and lets someone go when it has spare capacity for two or more people. No profit record is needed to hire.
 */
function runStaffing(
  market: FoodMarketState,
  people: Record<string, PersonState>,
  day: number,
  roll: () => number,
  /** How a business's day went, which tells it whether it needs another pair of hands or has one too many. */
  workload?: Workload,
): { market: FoodMarketState; people: Record<string, PersonState>; events: JobEvent[]; unfilled?: boolean } {
  // An owner who staffs it by hand hires and lets go themselves.
  if (market.staffByHand) return { market, people, events: [] };
  const job = (workerId: string, change: JobChange, wage: number, duty?: 'driver'): JobEvent => ({
    type: 'job',
    day,
    marketId: market.id,
    ownerId: market.ownerId,
    workerId,
    change,
    wage,
    ...(duty ? { duty } : {}),
  });
  // (Farms, warehouses, depots, food shops, mines, factories, luxury stores and builders are staffed by the chain engine.)
  const moving = market.kind === 'media' ? MEDIA_STAFF : market.kind === 'vet' ? VET_STAFF : market.kind === 'creatureStore' ? CREATURE_STORE_STAFF : market.kind === 'kennel' ? KENNEL_STAFF : market.kind === 'trainer' ? TRAINER_STAFF : market.kind === 'pit' ? PIT_STAFF : null;

  // Money running out: the newest worker goes. Hands standing idle: one too many.
  // A necessity business keeps its last worker (see necessityStaffing.ts): letting them go would only get them rehired.
  const keepsLastHand = NECESSITY_JOBS[market.kind] !== undefined && market.workers.length <= 1;
  const letGoWhich: ((w: Worker) => boolean) | null = keepsLastHand
    ? null
    : mustLetSomeoneGo(market, personOf(people, market.ownerId).bank)
    ? () => true
    : moving !== null && workload !== undefined && helpTooMany(market, workload, day, moving)
      ? () => true
      : null;
  if (letGoWhich) {
    const { market: smaller, worker } = letGo(market, letGoWhich);
    const person = personOf(people, worker.personId);
    return {
      market: smaller,
      people: { ...people, [worker.personId]: { ...person, role: 'unemployed' } },
      events: [job(worker.personId, 'fired', worker.wage, worker.duty)],
    };
  }

  // A business with a workload takes someone on when it couldn't get to everything today; others when they make money.
  const duty: 'driver' | undefined = undefined;
  const worth: number | undefined = undefined;
  const wants =
    moving !== null
      ? workload !== undefined && wantsHelp(market, workload, day, moving)
      : wantsToHire(market, day, staffRoom(buildingById(market.buildingId)), WORK_RULES.daysBetweenHires);
  if (!wants) return { market, people, events: [] };
  // Nobody hires someone in the cells, or with a name for crime.
  const seekers = Object.keys(people)
    .sort()
    .filter((id) => people[id].role === 'unemployed' && isHireable(people[id]) && !isPlayer(id));
  // Nobody looking for work: the owner will have to offer more to tempt someone. Plenty looking: they can offer less.
  if (seekers.length === 0) return { market: raiseOffer(market, mostToBid(market, worth)), people, events: [], unfilled: true };
  const chosen = seekers[Math.min(seekers.length - 1, Math.floor(roll() * seekers.length))];
  const wage = wageToOffer(market);
  const hired = hire(market, chosen, wage, day, duty);
  return {
    market: seekers.length >= WORK_RULES.plentyOfSeekers ? easeOffer(hired) : hired,
    people: { ...people, [chosen]: { ...personOf(people, chosen), role: 'worker' } },
    events: [job(chosen, 'hired', wage, duty)],
  };
}

/**
 * The worst thing that happened to a market today, as a politician would
 * see it, or null if nothing bad happened.
 */
/** A business the councillor may buy at a discount for a while, after a gang robs or wrecks it (2026-12-08). */
export interface Bargain {
  marketId: string;
  /** The owner when the bargain was offered: it ends if the business changes hands. */
  ownerId: string;
  /** The price, locked in when it was offered. */
  price: number;
  /** The last day it can be bought. */
  until: number;
}

/** The councillor's bargains are set in config/economy.ts (BARGAIN_RULES). */
import { BARGAIN_RULES } from '../config/economy';
export { BARGAIN_RULES };

/** The councillor was told of a bargain: a business in their town was robbed or wrecked by a gang. */
export interface BargainOfferedEvent {
  type: 'bargain-offered';
  day: number;
  marketId: string;
  ownerId: string;
  price: number;
  until: number;
  reason: 'robbed' | 'wrecked';
}

/** What a councillor pays for a business offered as a bargain: its value less the discount, less any repairs it needs. */
export function bargainPrice(market: FoodMarketState): number {
  const repairs = market.wrecked ? repairBill(market) : 0;
  return Math.max(1, Math.floor((businessValue(market.rent) * (100 - BARGAIN_RULES.discountPercent)) / 100) - repairs);
}

/**
 * Bargains for the councillor: a business in their town that a gang has robbed or wrecked is offered to them at a
 * discount for BARGAIN_RULES.days days. Bargains end when they run out or the business changes hands. Pure: returns
 * the bargains and the news of new ones.
 */
export function councillorBargains(
  markets: Readonly<Record<string, FoodMarketState>>,
  bargains: Readonly<Record<string, Bargain>>,
  events: readonly WorldEvent[],
  day: number,
  councillorTownId: string | null,
  politicians: Readonly<Record<string, PoliticianState>>,
): { bargains: Record<string, Bargain>; events: BargainOfferedEvent[] } {
  const next: Record<string, Bargain> = {};
  for (const [id, bargain] of Object.entries(bargains)) {
    const market = markets[id];
    if (market && market.ownerId === bargain.ownerId && bargain.until >= day) next[id] = bargain;
  }
  const offered: BargainOfferedEvent[] = [];
  if (councillorTownId === null) return { bargains: next, events: offered };
  for (const id of Object.keys(markets).sort()) {
    const market = markets[id];
    const reason = worstNewsToday(events, market);
    if (reason !== 'robbed' && reason !== 'wrecked') continue;
    if (next[id] || market.ownerId === PLAYER_ID || politicians[market.ownerId] || townOfBuilding(market.buildingId) !== councillorTownId) continue;
    const price = bargainPrice(market);
    const until = day + BARGAIN_RULES.days;
    next[id] = { marketId: id, ownerId: market.ownerId, price, until };
    offered.push({ type: 'bargain-offered', day, marketId: id, ownerId: market.ownerId, price, until, reason });
  }
  return { bargains: next, events: offered };
}

function worstNewsToday(todaysEvents: readonly WorldEvent[], market: FoodMarketState): BadNews | null {
  if (todaysEvents.some((e) => e.type === 'gang-war' && e.wrecked?.includes(market.id))) return 'wrecked';
  const here = todaysEvents.filter((e) => e.marketId === market.id);
  if (here.some((e) => e.type === 'protection' && e.punishment === 'wrecked')) return 'wrecked';
  if (here.some((e) => e.type === 'police-visit' && e.lookedAway)) return 'betrayed';
  if (here.some((e) => e.type === 'protection' && e.punishment !== null)) return 'robbed';
  if (market.cash < 0) return 'in-debt';
  return null;
}

/** Everyone a sale could affect. */
export interface BuyoutParties {
  politician: PoliticianState;
  market: FoodMarketState;
  people: Record<string, PersonState>;
  gangs: Record<string, GangState>;
  officers: Record<string, OfficerState>;
}

/**
 * After a politician has bought a business: the seller is out of work,
 * unless they own another business or had another living (a job, a gang,
 * catching), and the new owner reviews the staff. Changes `markets` and
 * `people` in place; returns the job news.
 */
export function afterPoliticianBuys(
  markets: Record<string, FoodMarketState>,
  people: Record<string, PersonState>,
  marketId: string,
  sellerId: string,
  politicianId: string,
  day: number,
): JobEvent[] {
  const events: JobEvent[] = [];
  if (!Object.values(markets).some((m) => m.ownerId === sellerId) && personOf(people, sellerId).role === 'shop-owner') {
    people[sellerId] = { ...personOf(people, sellerId), role: 'unemployed' };
  }
  const reviewed = reviewStaffForNewOwner(markets[marketId], NECESSITY_JOBS[markets[marketId].kind] !== undefined);
  markets[marketId] = reviewed.market;
  for (const change of reviewed.changes) {
    if (change.change === 'fired') people[change.personId] = { ...personOf(people, change.personId), role: 'unemployed' };
    events.push({
      type: 'job',
      day,
      marketId,
      ownerId: politicianId,
      workerId: change.personId,
      change: change.change === 'fired' ? 'fired-by-new-owner' : 'pay-cut',
      wage: change.wage,
    });
  }
  return events;
}

/**
 * A politician offers to buy a market whose owner has just had bad news,
 * and the owner decides (or `answer` decides for them: a fixed story moment, see directedActions.ts). Returns null if he isn't ready to make another
 * offer yet, or can't afford one. If the owner sells, the politician pays
 * them and takes over the business as it stands (stock, till and any
 * debt), and an owner who lived above the shop loses their home. The gang and police
 * deal with him from now on, starting afresh.
 */
export function runBuyoutOffer(
  parties: BuyoutParties,
  reason: BadNews,
  day: number,
  roll: () => number,
  relationships: Relationships,
  answer?: SellResponse,
): (BuyoutParties & { event: BuyoutOfferEvent }) | null {
  const { politician, market } = parties;
  const history = politician.offers[market.id];
  if (!readyToOffer(history, day)) return null;
  const owner = personOf(parties.people, market.ownerId);
  const buyer = personOf(parties.people, politician.id);
  // The owner's price for this politician: their feelings for them move it (see relationships.ts). Love also makes them more
  // likely to accept; hate only makes the price dearer.
  const base = offerPrice(history, usualRent(market), market.wrecked ? repairBill(market) : 0);
  const price = salePrice(base, relationships, market.ownerId, politician.id);
  if (base <= 0 || buyer.bank < price) return null;

  const racket = Object.values(parties.gangs).find((gang) => gang.rackets[market.id])?.rackets[market.id];
  const beat = Object.values(parties.officers).find((officer) => officer.beats[market.id])?.beats[market.id];
  const money = owner.bank + Math.max(0, market.cash);
  const scores = scoreSellOffer(base * acceptanceBoost(relationships, market.ownerId, politician.id), {
    money,
    stuckWrecked: market.wrecked && money < repairBill(market),
    inDebt: market.cash < 0,
    timesPunished: racket?.timesPunished ?? 0,
    trustInPolice: beat?.trust ?? 1,
  });
  const accepted = (answer ?? pickByScore(scores, roll)) === 'sell';
  const event: BuyoutOfferEvent = {
    type: 'buyout-offer',
    day,
    politicianId: politician.id,
    politicianName: knownAs(buyer),
    marketId: market.id,
    ownerId: market.ownerId,
    reason,
    price,
    accepted,
  };
  const afterOffer = recordOffer(politician, market.id, day, accepted);
  if (!accepted) return { ...parties, politician: afterOffer, event };

  const gangs = { ...parties.gangs };
  for (const id of Object.keys(gangs)) gangs[id] = newOwner(gangs[id], market.id);
  const officers = { ...parties.officers };
  for (const id of Object.keys(officers)) officers[id] = newOwnerOnBeat(officers[id], market.id);
  return {
    politician: afterOffer,
    market: { ...market, ownerId: politician.id },
    people: {
      ...parties.people,
      [market.ownerId]: {
        ...owner,
        bank: owner.bank + price,
        ...(owner.homeId === market.buildingId ? { homeless: true, homeId: null } : {}),
      },
      [politician.id]: { ...buyer, bank: buyer.bank - price },
    },
    gangs,
    officers,
    event,
  };
}

/** Everyone involved when a gang comes to collect from one market. */
interface CollectionParties {
  gang: GangState;
  market: FoodMarketState;
  ownerBank: number;
  /** The owner's savings (cash and bank) that this business's demand is weighed against: their share for this business. */
  ownerSavings: number;
  /** The police officer who could protect this market, if there is one. */
  officer: OfficerState | null;
  /** What the news calls the officer. */
  officerName: string;
  /** The officer's personal money. */
  officerBank: number;
  /** How ruthless the officer is: the ruthless take bribes, the honest rarely do. */
  officerRuthlessness: number;
  /** The gang members sent to collect. If they bring money in, they've provided for the gang. */
  collectorIds: string[];
}

/**
 * A gang comes to collect from a market. Before any officer is involved,
 * the owner simply pays or refuses the gang, and afterwards an officer
 * hears about it and offers protection. From then on the owner chooses
 * between paying the gang, paying the officer, or refusing both. A paid
 * officer turns the gang away (and the gang may try to bribe them), unless
 * the gang is already paying the officer to look the other way, in which
 * case the officer pockets both payments and the gang collects as usual.
 */
function runCollection(parties: CollectionParties, day: number, roll: () => number): CollectionParties & { events: WorldEvent[] } {
  let { gang, market, ownerBank, officer, officerBank } = parties;
  const { officerName, officerRuthlessness, collectorIds, ownerSavings } = parties;
  const done = () => ({ gang, market, ownerBank, ownerSavings, officer, officerName, officerBank, officerRuthlessness, collectorIds, events });
  const events: WorldEvent[] = [];
  const marketId = market.id;
  const racket = gang.rackets[marketId];
  const beat = officer?.beats[marketId];

  /** The gang collects from the owner (who has either already chosen, or chooses now). */
  const gangCollects = (ownerChoice?: OwnerResponse) => {
    const result = collect(gang, market, ownerBank, day, roll, ownerChoice, ownerSavings);
    ({ gang, market, ownerBank } = result);
    const c = result.collection;
    // Collecting the money, or punishing a refusal, is doing the pack's work.
    if (c.outcome === 'pay' || c.punishment !== null) gang = creditCollectors(gang, collectorIds, day);
    events.push({
      type: 'protection',
      day,
      gangId: gang.id,
      gangName: gang.name,
      marketId,
      ownerId: market.ownerId,
      demand: c.demand,
      recentIncome: c.recentIncome,
      paid: c.outcome === 'pay',
      response: c.response,
      punishment: c.punishment,
      stolen: c.stolen,
      nextDemand: c.nextDemand,
      collectorIds,
    });
  };

  if (!officer || !beat) {
    gangCollects();
    if (officer) {
      officer = offerProtection(officer, marketId);
      events.push({
        type: 'police-offer',
        day,
        officerId: officer.id,
        officerName,
        gangName: gang.name,
        marketId,
        ownerId: market.ownerId,
        fee: officer.beats[marketId].fee,
      });
    }
    return done();
  }

  const ownerMoney = ownerBank + Math.max(0, market.cash);
  const choice = pickByScore(scoreOwnerChoice(racket, beat, ownerMoney, bearable(racket.incomeSeen, ownerSavings)), roll) ?? 'refuse';
  if (choice !== 'pay-police') {
    // Not paying the officer, so there's no protection for the gang to buy off.
    officer = updateBeat(officer, marketId, { ...regainTrust(beat), bribe: null });
    gangCollects(choice === 'pay-gang' ? 'pay' : 'refuse');
    return done();
  }

  // The owner pays the officer for protection.
  ({ market, ownerBank } = payFromOwner(market, ownerBank, beat.fee));
  officerBank += beat.fee;
  const visit = {
    type: 'police-visit' as const,
    day,
    officerId: officer.id,
    officerName,
    gangId: gang.id,
    gangName: gang.name,
    marketId,
    ownerId: market.ownerId,
    fee: beat.fee,
    collectorIds,
  };

  const bribe = beat.bribe;
  if (bribe && bribe.payerId === gang.id && gang.bank >= bribe.amount) {
    // The officer has been bought: takes the gang's money too, and lets them in.
    gang = { ...gang, bank: gang.bank - bribe.amount };
    officerBank += bribe.amount;
    const betrayed = loseTrust(beat);
    officer = updateBeat(officer, marketId, betrayed);
    events.push({ ...visit, lookedAway: true, gangReaction: null, bribe: bribe.amount, trust: betrayed.trust });
    gangCollects();
    return done();
  }

  // The officer turns the gang away. The gang may try to buy the officer for next time.
  gang = turnAway(gang, marketId, day);
  let reaction: TurnedAwayReaction = 'backed-off';
  let offer = 0;
  let nextBeat = { ...beat, bribe: null as typeof beat.bribe };
  if (pickByScore(scoreTurnedAway(gang, racket, beat), roll) === 'bribe') {
    offer = bribeOffer(beat);
    if (pickByScore(scoreBribe(beat, offer, officerRuthlessness), roll) === 'accept') {
      reaction = 'bribe-accepted';
      gang = { ...gang, bank: gang.bank - offer };
      officerBank += offer;
      nextBeat = { ...nextBeat, bribe: { payerId: gang.id, amount: offer } };
    } else {
      reaction = 'bribe-refused';
    }
  }
  officer = updateBeat(officer, marketId, nextBeat);
  events.push({ ...visit, lookedAway: false, gangReaction: reaction, bribe: offer, trust: nextBeat.trust });
  return done();
}

/** Everything involving this NPC on the most recent day anything involved them. */
export function latestDayEventsFor(world: WorldState, npcId: string): WorldEvent[] {
  const latest = latestEventFor(world, npcId);
  if (!latest) return [];
  return world.events.filter((e) => e.day === latest.day && e.ownerId === npcId);
}

/** The most recent event involving this NPC, if any. */
export function latestEventFor(world: WorldState, npcId: string): WorldEvent | null {
  for (let i = world.events.length - 1; i >= 0; i--) {
    if (world.events[i].ownerId === npcId) return world.events[i];
  }
  return null;
}

/**
 * Whether an event belongs in the town news: everything except a shop's
 * ordinary day, which is only news when the shop is in debt, closed, or
 * being repaired.
 */
export function isNewsworthy(event: WorldEvent): boolean {
  // Officers paid to find nothing on smugglers are too common, and too quiet, for the daily news: the paper runs them as gossip once a week.
  if (event.type === 'smuggling' && event.outcome === 'looked-away') return event.day % 7 === 0;
  if (event.type === 'dividend') return false;
  if (event.type === 'business-loan' && event.act === 'paid') return false;
  if (event.type !== 'market-day') return true;
  return event.cash < 0 || event.closed || event.action === 'repair';
}

const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
/** "from the council ", "from the Crestview bank ", "from Ada Bell ", or nothing for news from before the property market. */
const sellerWord = (sellerId: string | null | undefined, nameOf: (id: string) => string) =>
  sellerId === undefined ? '' : sellerId === null ? 'from the council ' : /-bank-\d+$/.test(sellerId) ? `from ${bankName(sellerId)} ` : `from ${nameOf(sellerId)} `;
/** "the Crestview bank", from a bank's business id ("<town>-bank-<n>"). */
const bankName = (bankId: string) => `the ${TOWNS[bankId.replace(/-bank-\d+$/, '')]?.name ?? 'local'} bank`;
const items = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;

/** A one-line summary of an event, e.g. for the town news panel. */
/** News of a guard at one of the player's own businesses, or of the player seeing a gang off in person. */
function describeYourGuard(event: GuardFightEvent, nameOf: (npcId: string) => string): string {
  const place = `your ${businessWord(event.marketId)}`;
  const guard = `your ${getSpecies(event.guard.speciesId).name} (level ${event.guard.level})`;
  const paid = event.paid ?? 0;
  const coughed = paid > 0 ? ` and coughed up ${paid} ${paid === 1 ? 'coin' : 'coins'}` : '';
  if (event.inPerson) return `You chased ${event.gangName} away from ${place}. They ran${coughed}.`;
  const beast = event.beast ? `${event.hired ? 'their hired' : `${nameOf(event.memberId ?? '')}'s`} ${getSpecies(event.beast.speciesId).name} (level ${event.beast.level})` : 'their beast';
  if (event.winner === 'no-beast') return `${event.gangName} came to ${place}, took one look at ${guard} and remembered somewhere else to be.`;
  if (event.winner === 'guard') return `${event.gangName} came to ${event.atWar ? 'wreck' : 'collect from'} ${place}. ${capitalise(guard)} beat ${beast}, and they left${coughed}.`;
  return `${event.gangName} came to ${event.atWar ? 'wreck' : 'collect from'} ${place}. ${capitalise(beast)} beat ${guard}, and ${nameOf(event.memberId ?? '')} walked off with it${paid > 0 ? ` and ${paid} coins` : ''}! Find them and win it back.`;
}

export function describeWorldEvent(event: WorldEvent, nameOf: (npcId: string) => string): string {
  switch (event.type) {
    case 'market-day':
      return describeMarketDay(event, nameOf);
    case 'election-day':
      return describeElectionDay(event);
    case 'council-election':
      return describeCouncilElection(event, nameOf);
    case 'toxic-cloud':
      return `A toxic cloud rolled over ${event.townIds.map((t) => TOWNS[t]?.name ?? t).join(' and ')}: ${event.dead} people are dead and ${event.survivors} got out. ${nameOf(event.ownerId)} now ${isYou(nameOf(event.ownerId)) ? 'own' : 'owns'} ${event.businesses} businesses there.`;
    case 'assassination':
      return describeAssassination(event, nameOf);
    case 'avenger':
      return describeAvenger(event, nameOf);
    case 'uprising':
      return describeUprising(event);
    case 'player-caught':
      if (event.act === 'fined') return `${nameOf(event.officerId)} caught you in the act${event.amount > 0 ? `, and fined you ${coins(event.amount)}` : ''}.`;
      if (event.act === 'bribed') return `${nameOf(event.officerId)} caught you in the act, and then forgot all about it for ${coins(event.amount)}.`;
      return `${nameOf(event.officerId)} caught you in the act. You won the argument.`;
    case 'special-taxes':
      return describeSpecialTaxes(event, nameOf);
    case 'presidential-election':
      return describePresidentialElection(event, nameOf);
    case 'protection':
      return describeProtection(event, nameOf);
    case 'police-offer':
      return `${event.officerName} heard about ${event.gangName} and offered to protect ${nameOf(event.ownerId)}'s ${businessWord(event.marketId)} for ${coins(event.fee)} a visit.`;
    case 'police-visit':
      return describePoliceVisit(event, nameOf);
    case 'buyout-offer':
      return describeBuyoutOffer(event, nameOf);
    case 'bargain-offered':
      return `${businessWord(event.marketId)} owned by ${nameOf(event.ownerId)} was ${event.reason} by a gang. As councillor you may buy it for ${coins(event.price)} until day ${event.until}.`;
    case 'building-started': {
      const floors = readFloorsSiteId(event.buildingId);
      const what = floors
        ? `${floors.to - floors.from + 1} more floors on a building in ${TOWNS[event.townId]?.name ?? event.townId} (floors ${floors.from} to ${floors.to})`
        : `a new ${plotBuildingWord(event.buildingId)} in ${TOWNS[event.townId]?.name ?? event.townId}`;
      if (event.clearedById) {
        return `${nameOf(event.ownerId)} is clearing the woods by ${TOWNS[event.townId]?.name ?? event.townId} for a new ${plotBuildingWord(event.buildingId)}, for ${coins(event.price)}. ${nameOf(event.clearedById)}'s tree company has the axes.`;
      }
      const land = event.landSellerId ? ` (${coins(event.landPrice ?? 0)} of it to ${nameOf(event.landSellerId)} for the air rights)` : '';
      return event.marketId
        ? `${nameOf(event.ownerId)} hired ${nameOf(event.builderOwnerId ?? '')}'s builders to put up ${what}, for ${coins(event.price)}${land}.`
        : `${nameOf(event.ownerId)} wants to put up ${what}, for ${coins(event.price)}${land}, once there's a builder in the county to do it.`;
    }
    case 'land-cleared':
      return `The last tree is down by ${TOWNS[event.townId]?.name ?? event.townId}. The land is ${nameOf(event.ownerId)}'s now, ${nameOf(event.companyOwnerId)}'s tree company is ${coins(event.price)} better off, and the squirrels have been given no notice at all.`;
    case 'building-finished': {
      const floors = readFloorsSiteId(event.buildingId);
      if (floors) {
        const units = Array.from({ length: floors.to - floors.from + 1 }, (_, i) => floorUnits(floors.baseId, floors.from + i)).flat();
        const homes = units.filter((id) => buildingById(id).kind === 'home').length;
        const stores = units.length - homes;
        return `Floors ${floors.from} to ${floors.to} on a building in ${TOWNS[event.townId]?.name ?? event.townId} are finished: ${stores === 0 ? '' : `${stores} storefront${stores === 1 ? '' : 's'} and `}${homes} homes. ${nameOf(event.ownerId)} owns them.`;
      }
      return `The new ${plotBuildingWord(event.buildingId)} in ${TOWNS[event.townId]?.name ?? event.townId} is finished. ${nameOf(event.ownerId)} owns it.`;
    }
    case 'building-abandoned':
      return `Work on the new ${plotBuildingWord(event.buildingId)} in ${TOWNS[event.townId]?.name ?? event.townId} stopped for good: ${nameOf(event.ownerId)}, who was paying for it, is gone.`;
    case 'business-bought': {
      const seller = nameOf(event.ownerId);
      const sold = `${nameOf(event.buyerId)} bought ${seller}'s ${businessWord(event.marketId)} as a going concern, for ${coins(event.price)}.`;
      return event.lostHome ? `${sold} ${seller} lost the home above it.` : sold;
    }
    case 'job':
      return describeJob(event, nameOf);
    case 'pit-night': {
      const owner = nameOf(event.ownerId);
      const fighter = (id: string, c: Creature) => `${nameOf(id)}'s ${getSpecies(c.speciesId).name} (level ${c.level})`;
      const top = event.bouts[0];
      const bet = event.bouts.reduce((n, b) => n + b.pot, 0);
      const headline = top
        ? ` ${capitalise(fighter(top.winner === 'a' ? top.aId : top.bId, top.winner === 'a' ? top.a : top.b))} beat ${fighter(top.winner === 'a' ? top.bId : top.aId, top.winner === 'a' ? top.b : top.a)} in the main event.`
        : '';
      const yours = event.player ? ` You staked ${coins(event.player.staked)} on the card and ${event.player.won > 0 ? `won ${coins(event.player.won)}` : 'lost'}.` : '';
      return `Fight night at ${owner === 'you' ? 'your' : `${owner}'s`} pit: ${event.crowd === 1 ? '1 paid' : `${event.crowd} paid`} to watch ${event.bouts.length === 1 ? '1 bout' : `${event.bouts.length} bouts`}.${headline} ${coins(bet)} changed hands at the betting table; the house took ${coins(event.takings)}.${yours}`;
    }
    case 'kennel': {
      const who = nameOf(event.ownerId);
      const whose = who === 'you' ? 'your' : `${who}'s`;
      const names = event.turnedOut.map((s) => getSpecies(s).name);
      const list = names.length <= 1 ? (names[0] ?? 'creature') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
      return event.marketId
        ? `The kennel turned ${whose} ${list} out into the wild. The board wasn't paid.`
        : `With no kennel anywhere near, ${who} let ${who === 'you' ? 'your' : 'their'} ${list} go back to the wild.`;
    }
    case 'stolen-guard': {
      const it = `your ${getSpecies(event.speciesId).name} (level ${event.level})`;
      if (event.act === 'won-back') return `You took ${it} back from ${nameOf(event.holderId)}. It pretended not to have missed you.`;
      if (event.act === 'came-home') return `With nobody left to hold it, ${it} found its own way home. It won't say what happened.`;
      return `${nameOf(event.holderId)} is looking after ${it} for the gang now.`;
    }
    case 'guard-fight': {
      if (isPlayer(event.ownerId)) return describeYourGuard(event, nameOf);
      const owner = nameOf(event.ownerId);
      const guard = `${owner}'s guard ${getSpecies(event.guard.speciesId).name} (level ${event.guard.level})`;
      if (event.winner === 'no-beast') return `${event.gangName} came to collect from ${owner}'s ${businessWord(event.marketId)}, took one look at ${guard} and remembered somewhere else to be.`;
      const beast = event.beast ? `${nameOf(event.memberId ?? '')}'s ${getSpecies(event.beast.speciesId).name} (level ${event.beast.level})` : 'their beast';
      const paid = event.paid ?? 0;
      return event.winner === 'guard'
        ? event.atWar
        ? `${event.gangName} came to wreck ${owner}'s ${businessWord(event.marketId)}, and ${guard} saw them off.`
        : `${event.gangName} set ${beast} on ${guard}, and lost. ${paid > 0 ? `They paid ${owner} ${coins(paid)} and left` : 'They left'} ${owner}'s ${businessWord(event.marketId)} with nothing but bite marks.`
        : event.atWar
        ? `${event.gangName} set ${beast} on ${guard}, and won. They wrecked ${owner}'s ${businessWord(event.marketId)} and walked off with the guard.`
        : `${event.gangName} set ${beast} on ${guard}, and won. They walked off with the guard${paid > 0 ? `, and ${coins(paid)} of ${owner}'s` : `, though ${owner} had nothing to pay`}.`;
    }
    case 'catcher':
      if (event.change === 'started' && event.quitJob) return `${nameOf(event.ownerId)} quit their job: there's better money in catching wild creatures for the creature stores.`;
      return event.change === 'started'
        ? `${nameOf(event.ownerId)}, out of work and out of money, took a net and a bag of creature food and set out to catch wild creatures for a living.`
        : `${nameOf(event.ownerId)} gave up catching creatures. "The grass bites back."`;
    case 'joined-gang':
      if (event.invitedById) return `${nameOf(event.invitedById)} talked ${nameOf(event.ownerId)} into joining ${event.gangName}.`;
      if (isPlayer(event.ownerId)) return `${nameOf(event.ownerId)} joined ${event.gangName}.`;
      return `${nameOf(event.ownerId)} had run out of money and options, and joined ${event.gangName}.`;
    case 'threat':
      return describeThreat(event, nameOf);
    case 'share-bought':
      if (event.sellerId) {
        const whose = nameOf(event.sellerId) === 'you' ? 'your' : `${nameOf(event.sellerId)}'s`;
        if (event.buyerId === event.ownerId) return `${capitalise(nameOf(event.buyerId))} bought back ${whose} ${event.sharePercent}% share of their ${businessWord(event.marketId)}, for ${coins(event.price)}.`;
        return `${capitalise(nameOf(event.buyerId))} bought ${nameOf(event.sellerId) === 'you' ? 'your' : `${nameOf(event.sellerId)}'s`} ${event.sharePercent}% share of ${nameOf(event.ownerId)}'s ${businessWord(event.marketId)}, for ${coins(event.price)}.`;
      }
      return `${capitalise(nameOf(event.buyerId))} bought a ${event.sharePercent}% share of ${nameOf(event.ownerId)}'s ${businessWord(event.marketId)}, for ${coins(event.price)}.`;
    case 'repaired':
      return `Builders finished repairing ${nameOf(event.ownerId) === 'you' ? 'your' : `${nameOf(event.ownerId)}'s`} ${businessWord(event.marketId)}, for ${coins(event.price)}. It opens tomorrow.`;
    case 'building-offer':
      return `${capitalise(nameOf(event.buyerId))} offered ${coins(event.price)} for ${nameOf(event.ownerId) === 'you' ? 'your' : `${nameOf(event.ownerId)}'s`} ${buildingById(event.buildingId).kind === 'home' ? 'home' : 'building'} in ${TOWNS[townOfBuilding(event.buildingId)]?.name ?? 'town'}, good until day ${event.untilDay}.`;
    case 'sale-offer':
      return `${capitalise(nameOf(event.buyerId))} offered ${coins(event.price)} for ${nameOf(event.ownerId) === 'you' ? 'your' : `${nameOf(event.ownerId)}'s`} ${businessWord(event.marketId)}, good until day ${event.untilDay}.`;
    case 'business-loan': {
      const what = `${event.share ? 'a share of ' : ''}the ${businessWord(event.marketId)}`;
      const bank = bankName(event.lenderId);
      const who = capitalise(nameOf(event.ownerId));
      switch (event.act) {
        case 'taken':
          return `${who} borrowed ${coins(event.amount)} from ${bank} to buy ${what}.`;
        case 'paid':
          return `${who} paid ${coins(event.amount)} on the loan for ${what}.`;
        case 'missed':
          return `${who} missed a payment on the loan for ${what}.`;
        case 'repaid':
          return `${who} paid off the loan for ${what}.`;
        case 'repossessed':
          return `${who} fell ${LOAN_RULES.missedPaymentsToLose} payments behind, and ${bank} took back ${what}, with ${coins(event.amount)} still owing.`;
      }
      break;
    }
    case 'dividend':
      return `${nameOf(event.ownerId)} took ${coins(event.amount)} as a partner in the ${businessWord(event.marketId)}.`;
    case 'changed-trade':
      return `Nobody needs another food shop, so ${nameOf(event.ownerId)} painted over the sign: it's a ${businessWord(event.marketId)} now.`;
    case 'left-gang':
      if (event.retired) return `${nameOf(event.ownerId)} has retired from ${event.gangName}, with a bag of coins and no further questions.`;
      return `${nameOf(event.ownerId)} left ${event.gangName} to go straight: honest work pays better.`;
    case 'kicked-out':
      return `${capitalise(event.gangName)} threw ${nameOf(event.ownerId)} out: nothing brought in for a month.`;
    case 'gang-formed': {
      // The player, if they're one of them, is named first ("you and Abel").
      const names = [...event.memberIds].sort((a, b) => Number(isPlayer(b)) - Number(isPlayer(a))).map(nameOf);
      const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
      return `${list} banded together as ${event.gangName}.`;
    }
    case 'shop-claimed':
      return `${capitalise(event.gangName)} set their sights on ${nameOf(event.ownerId)}'s ${businessWord(event.marketId)}.`;
    case 'investigation':
      return describeInvestigation(event, nameOf);
    case 'killed':
      if (event.townHall) return `${nameOf(event.ownerId)} was in Town Hall when it came down. Only a hat has been found.`;
      if (event.overthrown) return `${nameOf(event.ownerId)}, lately boss of ${event.gangName}, was found dead after a frank exchange of views with the members.${event.heirId ? ` ${nameOf(event.heirId)} took in their creatures.` : ''}`;
      return `${nameOf(event.ownerId)} was found dead. ${capitalise(event.gangName)} had stopped carrying anyone who didn't bring money in.${event.heirId ? ` ${nameOf(event.heirId)} took in their creatures.` : ''}`;
    case 'rent-set':
      return `${nameOf(event.ownerId)}'s rent ${event.to > event.from ? 'went up' : 'came down'} from ${coins(event.from)} to ${coins(event.to)} a day, set by ${nameOf(event.byId)}.`;
    case 'police-change':
      return event.change === 'joined'
        ? `${nameOf(event.ownerId)} joined the police in ${TOWNS[event.townId]?.name ?? 'town'}.`
        : event.change === 'left'
          ? `${nameOf(event.ownerId)} left the police in ${TOWNS[event.townId]?.name ?? 'town'}: the council no longer needs them.`
          : `${nameOf(event.ownerId)} was promoted to rank ${event.rank} in the ${TOWNS[event.townId]?.name ?? 'town'} police.`;
    case 'police-pay':
      return `The ${TOWNS[event.townId]?.name ?? 'town'} council paid ${event.payments.length} officer${event.payments.length === 1 ? '' : 's'}.`;
    case 'joke-goods': {
      const { 'cherry-leaves': leaves, 'zoom-dust': dust } = event.sold;
      const gang = capitalise(event.gangName);
      if (dust === 0) return `${gang} sold ${coins(leaves)} of Cherry-Leaves in an evening. Several people have postponed Thursday.`;
      if (leaves === 0) return `${gang} sold ${coins(dust)} of Zoom-Dust in an evening. The town square has been swept nine times.`;
      return `${gang} sold ${coins(leaves)} of Cherry-Leaves and ${coins(dust)} of Zoom-Dust in an evening. Half the town is lying down and the other half is lapping them.`;
    }
    case 'gang-war':
      return describeWar(event, nameOf);
    case 'smuggling': {
      const load = `${event.quantity} ${blackMarketItem(event.itemId).name}`;
      const who = capitalise(nameOf(event.ownerId));
      if (event.outcome === 'robbed') return `${capitalise(event.gangName ?? 'a gang')} relieved ${nameOf(event.ownerId)} of ${load}, and left a leaflet about protection.`;
      if (event.outcome === 'looked-away') return `${capitalise(nameOf(event.officerId ?? ''))} searched ${nameOf(event.ownerId)}'s very heavy bag, found ${coins(event.coins)} from ${event.gangName}, and wished them a pleasant evening.`;
      return `${capitalise(nameOf(event.officerId ?? ''))} caught ${nameOf(event.ownerId)} with ${load}. ${who} said it was for a friend.${event.coins > 0 ? ` The fine was ${coins(event.coins)}.` : ''}`;
    }
    case 'gang-vote': {
      const [first, second] = event.tally;
      const score = `${first.votes} ${first.votes === 1 ? 'vote' : 'votes'} to ${second?.votes ?? 0}`;
      const stared = event.leaned.length > 0 ? ` ${event.leaned.length} of them voted while being stared at.` : '';
      const kept = event.ownerId === event.previousId;
      return `${capitalise(event.gangName)} voted. ${capitalise(nameOf(event.ownerId))} ${kept ? `held on as boss against ${nameOf(second?.id ?? event.ownerId)}` : `took over from ${nameOf(event.previousId)} as boss`}, ${score}.${stared}`;
    }
    case 'gang-coup': {
      const pockets = event.robbed > 0 ? ` and ${coins(event.robbed)} lighter` : '';
      // (An NPC boss brought down by NPCs is killed, which is news of its own.)
      if (event.won && !isPlayer(event.ownerId) && !isPlayer(event.bossId)) return `${nameOf(event.ownerId)} took over ${event.gangName} in a coup. ${nameOf(event.bossId)} objected, briefly.`;
      return event.won
        ? `${capitalise(nameOf(event.ownerId))} took over ${event.gangName} in a coup. For ${nameOf(event.bossId)}, it's early retirement: out on the street${pockets}.`
        : `A coup in ${event.gangName} went badly for ${nameOf(event.ownerId)}: out on the street${pockets}. The boss would like everyone to get back to work.`;
    }
    case 'gang-leader':
      return event.reason === 'overthrown'
        ? `${capitalise(event.gangName)} overthrew ${nameOf(event.previousId ?? event.ownerId)}. ${nameOf(event.ownerId)} leads them now.`
        : `${nameOf(event.ownerId)} leads ${capitalise(event.gangName)}.`;
    case 'gang-disbanded':
      return `${capitalise(event.gangName)} fell apart: with nothing left to squeeze, its members went their own ways.`;
    case 'moved-away':
      return `With no work and no money left, ${nameOf(event.ownerId)} left ${TOWNS[event.townId]?.name ?? 'town'} for good.`;
    case 'home-bought': {
      const what = event.toLet ? `a home in ${TOWNS[event.townId]?.name ?? 'town'} to let` : `a home in ${TOWNS[event.townId]?.name ?? 'town'}`;
      const loan =
        event.owed === 0
          ? ', in cash'
          : event.lenderId
            ? `, borrowing from ${bankName(event.lenderId)} (${coins(event.owed ?? event.price)} to pay back)`
            : ', to be paid off a little each day';
      return `${nameOf(event.ownerId)} bought ${what} ${sellerWord(event.sellerId, nameOf)}for ${coins(event.price)}${loan}.`;
    }
    case 'home-lost': {
      const what = buildingById(event.buildingId).kind === 'home' ? 'their home' : 'their building';
      const taker = event.lenderId ? bankName(event.lenderId) : 'the council';
      return `${nameOf(event.ownerId)} fell ${HOME_RULES.missedPaymentsToLose} payments behind, and ${taker} took ${what} with ${coins(event.owed)} still owing.`;
    }
    case 'property-bought': {
      const loan = event.owed === 0 ? ', in cash' : event.lenderId ? `, borrowed from ${bankName(event.lenderId)} (${coins(event.owed ?? event.price)} to pay back)` : '';
      return event.ownBusiness
        ? `${nameOf(event.ownerId)} bought the building their ${businessWord(event.marketId)} trades from ${sellerWord(event.sellerId, nameOf)}for ${coins(event.price)}${loan}.`
        : `${nameOf(event.ownerId)} bought a ${businessWord(event.marketId)}'s building ${sellerWord(event.sellerId, nameOf)}for ${coins(event.price)}${loan}, and its rent now goes to them.`;
    }
    case 'black-market-sales':
      return `${nameOf(event.buyerId)} bought ${event.quantity} ${blackMarketItem(event.itemId).name} from ${nameOf(event.ownerId)} of ${event.gangName}, at ${coins(event.price)} each. No receipt was offered.`;
    case 'creature-sold':
      return `${capitalise(nameOf(event.buyerId))} bought ${isYou(nameOf(event.ownerId)) ? 'your' : `${nameOf(event.ownerId)}'s`} level ${event.level} ${getSpecies(event.speciesId).name} at the creature store for ${coins(event.price)}. ${capitalise(nameOf(event.ownerId))} got ${coins(event.gets)}, and the store kept the rest.`;
    case 'luxury-sales':
      return `${nameOf(event.ownerId)}'s luxury store sold ${event.buyerIds.length === 1 ? 'a fine thing' : `${event.buyerIds.length} fine things`} at ${coins(event.price)} each, to ${event.buyerIds.map(nameOf).join(', ')}.`;
    case 'media-sales':
      return `${nameOf(event.ownerId)}'s media company polished the reputation${event.buyerIds.length === 1 ? '' : 's'} of ${event.buyerIds.map(nameOf).join(', ')}, at ${coins(event.price)} a time. "Misunderstood local entrepreneur${event.buyerIds.length === 1 ? '' : 's'}."`;
    case 'bank-taken-over':
      return `${nameOf(event.formerOwnerId)} went broke, and ${nameOf(event.ownerId)} took over ${bankName(event.marketId)}, putting in ${coins(event.cost)}.`;
    case 'allowance-paid':
      return `The ${TOWNS[event.townId]?.name ?? 'town'} council paid ${event.recipientIds.length} of its poorer people an allowance of ${coins(event.each)}.`;
    case 'council-job':
      return event.change === 'hired'
        ? `The ${TOWNS[event.townId]?.name ?? 'town'} council took on ${nameOf(event.ownerId)} for ${coins(event.wage)} a day.`
        : `Short of money, the ${TOWNS[event.townId]?.name ?? 'town'} council let ${nameOf(event.ownerId)} go.`;
    case 'moved': {
      const from = TOWNS[event.fromTownId]?.name ?? 'town';
      const to = TOWNS[event.townId]?.name ?? 'town';
      if (event.reason === 'rent') return `${nameOf(event.ownerId)} moved from ${from} to ${to}, where the rent is cheaper.`;
      return event.reason === 'work'
        ? `${nameOf(event.ownerId)} moved from ${from} to ${to}, where there was work.`
        : `${nameOf(event.ownerId)} packed up and moved from ${from} to ${to}, looking for a fresh start.`;
    }
    case 'passed-away':
      return `Someone died of old age in ${TOWNS[event.townId]?.name ?? 'town'}.`;
    case 'born':
      return `A baby was born in ${TOWNS[event.townId]?.name ?? 'town'}.`;
    case 'came-of-age':
      return `${nameOf(event.ownerId)} came of age in ${TOWNS[event.townId]?.name ?? 'town'}, with nothing to their name yet.`;
    case 'arrived':
      return event.reason === 'work'
        ? `${nameOf(event.ownerId)} came to ${TOWNS[event.townId]?.name ?? 'town'}, hearing there was work.`
        : `${nameOf(event.ownerId)} drifted into ${TOWNS[event.townId]?.name ?? 'town'}, looking for a fresh start.`;
    case 'shop-closed':
      if (event.bankrupt) return `${nameOf(event.ownerId)}'s ${businessWord(event.marketId)} went bankrupt, ${coins(event.writtenOff ?? 0)} of debt written off.`;
      return `${nameOf(event.ownerId)}'s ${businessWord(event.marketId)} closed for good, ${coins(event.debt)} in debt.`;
    case 'shop-opened': {
      const who = nameOf(event.ownerId);
      const before: Partial<Record<Role, string>> = {
        'gang-member': `${who}, still running with the gang, put`,
        worker: `${who} gave up a job on the till and put`,
        unemployed: `${who} put`,
      };
      const what = { 'tree company': 'starting a tree company', farm: 'taking on an empty farm', warehouse: 'taking on an empty warehouse', depot: 'taking on an empty depot', bank: 'opening a bank', 'luxury store': 'opening a luxury store', mine: 'taking on an empty mine', factory: 'taking on an empty factory', builder: 'setting up as a builder', 'media company': 'opening a media company', vet: 'opening a vet clinic', 'creature store': 'opening a creature store', kennel: 'opening a kennel', 'training company': 'opening a training company', 'fighting pit': 'opening a fighting pit', mill: 'opening a mill', workshop: 'opening a workshop', 'clothing store': 'opening a clothing store', brewery: 'opening a brewery', tavern: 'opening a tavern', barber: 'setting up as a barber', sawmill: 'opening a sawmill', joinery: 'opening a joinery', 'furniture store': 'opening a furniture store', 'paper mill': 'opening a paper mill', 'printing press': 'starting a newspaper', newsstand: 'opening a newsstand', 'coffee roaster': 'opening a coffee roaster', café: 'opening a café', shop: 'opening a shop' }[businessWord(event.marketId)];
      return `${before[event.formerRole] ?? `${who} put`} ${coins(event.cost)} of savings into ${what}.`;
    }
    case 'released':
      return `${nameOf(event.ownerId)} came out of the cells after ${event.days} days, with no money and a name nobody will hire.`;
  }
}

/** e.g. "Officer Hale arrested Milo of the Lamplighters for the robbery at Edda's shop. Milo paid a 15-coin fine and was back on the street by lunch." */
function describeInvestigation(event: InvestigationEvent, nameOf: (npcId: string) => string): string {
  const at = `the ${event.crime} at ${nameOf(event.ownerId)}'s ${businessWord(event.marketId)}`;
  if (!event.arrestedId) {
    return event.paidToLookAway
      ? `${event.officerName} looked into ${at}, and somehow found nothing. ${capitalise(event.gangName)} pay well.`
      : `${event.officerName} looked into ${at}, but couldn't make an arrest.`;
  }
  const who = nameOf(event.arrestedId);
  const arrest = `${event.officerName} arrested ${who} of ${event.gangName} for ${at}.`;
  if (event.jailed) return `${arrest} ${who} couldn't pay the fine, went to the cells, and was dropped by the gang.`;
  return event.fine > 0
    ? `${arrest} ${who} paid a ${event.fine}-coin fine and was back on the street by lunch.`
    : `${arrest} ${who} had nothing to pay a fine with, and walked out with a worse name.`;
}

const capitalise = (text: string) => text[0].toUpperCase() + text.slice(1);

/** e.g. "You robbed Wren of 12 coins." */
function describeThreat(event: ThreatEvent, nameOf: (npcId: string) => string): string {
  const who = nameOf(event.byId);
  const victim = nameOf(event.ownerId);
  const place = event.marketId ? businessWord(event.marketId) : '';
  const cut = event.gangCut ? ` (${coins(event.gangCut)} of it to the gang)` : '';
  if (event.seenOffBy) {
    const beast = getSpecies(event.seenOffBy).name;
    const tried: Record<ThreatEvent['act'], string> = {
      robbed: `tried to rob ${victim}`,
      extorted: `tried to shake down ${victim}'s ${place}`,
      'demanded-job': `tried to bully ${victim} into a job at the ${place}`,
      'demanded-cut': `demanded a share of ${victim}'s ${place}`,
      'forced-sale': `tried to force ${victim} to sell the ${place}`,
      wrecked: `came for ${victim}'s ${place}`,
    };
    const them = who === 'you' ? 'you' : 'them';
    const paid = event.amount > 0 ? `, and ${who === 'you' ? 'you' : 'they'} paid ${victim} ${coins(event.amount)} for the trouble` : '';
    return `${capitalise(who)} ${tried[event.act]}, but ${victim}'s ${beast} saw ${them} off${paid}.`;
  }
  switch (event.act) {
    case 'robbed':
      return `${who} robbed ${victim} of ${coins(event.amount)}${cut}.`;
    case 'extorted':
      return `${who} leaned on ${victim} and walked out of the ${place} with ${coins(event.amount)}${cut}.`;
    case 'demanded-job':
      return `${who} threatened ${victim} into a job at the ${place}, for ${coins(event.amount)} a day.`;
    case 'demanded-cut':
      return event.gaveIn
        ? `${who} leaned on ${victim} until they gave up a ${event.amount}% share of the ${place}.`
        : `${who} demanded a share of ${victim}'s ${place}. ${capitalise(victim)} held out, for now.`;
    case 'wrecked':
      return `${who} wrecked ${event.ownerId === event.byId ? 'your own' : `${victim}'s`} ${place} with a creature's power.`;
    case 'forced-sale':
      return event.gaveIn
        ? `${who} forced ${victim} to sell the ${place}, for ${coins(event.amount)}.`
        : `${who} tried to force ${victim} to sell the ${place}. ${capitalise(victim)} held out, for now.`;
  }
}

/** e.g. "Marta took on Wren at the shop for 8 coins a day." */
function describeJob(event: JobEvent, nameOf: (npcId: string) => string): string {
  const boss = nameOf(event.ownerId);
  const worker = nameOf(event.workerId);
  const place = businessWord(event.marketId);
  switch (event.change) {
    case 'hired':
      return {
        'tree company': `${boss} handed ${worker} an axe and a hard hat at the tree company, for ${coins(event.wage)} a day.`,
        farm:
          event.duty === 'driver'
            ? `${boss} took on ${worker} to drive the farm's truck for ${coins(event.wage)} a day.`
            : `${boss} took on ${worker} as a farm hand for ${coins(event.wage)} a day.`,
        warehouse: `${boss} took on ${worker} as a truck driver for ${coins(event.wage)} a day.`,
        depot: `${boss} took on ${worker} at the depot for ${coins(event.wage)} a day.`,
        bank: `${boss} took on ${worker} as a bank teller for ${coins(event.wage)} a day.`,
        'luxury store': `${boss} took on ${worker} behind the counter for ${coins(event.wage)} a day.`,
        mine:
          event.duty === 'driver'
            ? `${boss} took on ${worker} to drive the mine's truck for ${coins(event.wage)} a day.`
            : `${boss} took on ${worker} as a miner for ${coins(event.wage)} a day.`,
        factory:
          event.duty === 'driver'
            ? `${boss} took on ${worker} to drive the factory's truck for ${coins(event.wage)} a day.`
            : `${boss} took on ${worker} at the factory bench for ${coins(event.wage)} a day.`,
        builder: `${boss} took on ${worker} as a builder for ${coins(event.wage)} a day.`,
        'media company': `${boss} took on ${worker} as a spin doctor for ${coins(event.wage)} a day.`,
        vet: `${boss} took on ${worker} as a vet nurse for ${coins(event.wage)} a day.`,
        'creature store': `${boss} took on ${worker} at the creature store for ${coins(event.wage)} a day.`,
        kennel: `${boss} took on ${worker} as a kennel hand for ${coins(event.wage)} a day.`,
        'training company': `${boss} took on ${worker} at the training yard for ${coins(event.wage)} a day.`,
        'fighting pit': `${boss} took on ${worker} to take bets at the pit for ${coins(event.wage)} a day.`,
        mill: `${boss} took on ${worker} at the mill for ${coins(event.wage)} a day.`,
        workshop: `${boss} took on ${worker} at the sewing bench for ${coins(event.wage)} a day.`,
        'clothing store': `${boss} took on ${worker} at the clothing store for ${coins(event.wage)} a day.`,
        brewery: `${boss} took on ${worker} at the brewery for ${coins(event.wage)} a day.`,
        tavern: `${boss} took on ${worker} behind the bar for ${coins(event.wage)} a day.`,
        barber: `${boss} took on ${worker} as a barber for ${coins(event.wage)} a day.`,
        sawmill: `${boss} took on ${worker} at the sawmill for ${coins(event.wage)} a day.`,
        joinery: `${boss} took on ${worker} as a joiner for ${coins(event.wage)} a day.`,
        'furniture store': `${boss} took on ${worker} at the furniture store for ${coins(event.wage)} a day.`,
        'paper mill': `${boss} took on ${worker} at the paper mill for ${coins(event.wage)} a day.`,
        'printing press': `${boss} took on ${worker} at the printing press for ${coins(event.wage)} a day.`,
        newsstand: `${boss} took on ${worker} to shout the headlines for ${coins(event.wage)} a day.`,
        'coffee roaster': `${boss} took on ${worker} at the coffee roaster for ${coins(event.wage)} a day.`,
        café: `${boss} took on ${worker} as a barista for ${coins(event.wage)} a day.`,
        shop: `${boss} took on ${worker} at the shop for ${coins(event.wage)} a day.`,
      }[place];
    case 'fired':
      return {
        'tree company': `With too little wood wanted, ${boss} let ${worker} go from the tree company.`,
        farm:
          event.duty === 'driver'
            ? `With little for the truck to carry, or money running short, ${boss} let ${worker} go from driving the farm's truck.`
            : `With more food than the shops would buy, or money running short, ${boss} let ${worker} go from the farm.`,
        warehouse: `With too little to haul, or money running short, ${boss} let ${worker} go from the warehouse.`,
        depot: `With too little coming through, or money running short, ${boss} let ${worker} go from the depot.`,
        bank: `The bank was losing money, and ${boss} let ${worker} go from the counter.`,
        'luxury store': `Fine goods weren't selling, and ${boss} let ${worker} go from behind the counter.`,
        mine:
          event.duty === 'driver'
            ? `With little for the truck to carry, or money running short, ${boss} let ${worker} go from driving the mine's truck.`
            : `With more dug than the factories would buy, or money running short, ${boss} let ${worker} go from the mine.`,
        factory:
          event.duty === 'driver'
            ? `With little for the truck to carry, or money running short, ${boss} let ${worker} go from driving the factory's truck.`
            : `With goods piling up or nothing to work, or money running short, ${boss} let ${worker} go from the factory bench.`,
        builder: `With too little building work, or money running short, ${boss} let ${worker} go from the building gang.`,
        'media company': `With too few bad names to polish, or money running short, ${boss} let ${worker} go from the media company.`,
        vet: `With too few hurt creatures coming in, or money running short, ${boss} let ${worker} go from the vet clinic.`,
        'creature store': `With hardly anyone buying creature food, ${boss} let ${worker} go from the creature store.`,
        kennel: `With too few creatures boarding, ${boss} let ${worker} go from the kennel.`,
        'training company': `With too few creatures to teach, ${boss} let ${worker} go from the training yard.`,
        'fighting pit': `With the crowds thinning, ${boss} let ${worker} go from the pit.`,
        mill: `With too little cloth wanted, ${boss} let ${worker} go from the mill.`,
        workshop: `With too few clothes wanted, ${boss} let ${worker} go from the sewing bench.`,
        'clothing store': `With too few customers, ${boss} let ${worker} go from the clothing store.`,
        brewery: `With too little ale wanted, ${boss} let ${worker} go from the brewery.`,
        tavern: `With the bar too quiet, ${boss} let ${worker} go.`,
        barber: `With too few heads to cut, ${boss} let ${worker} go.`,
        sawmill: `With too little timber wanted, ${boss} let ${worker} go from the sawmill.`,
        joinery: `With nobody needing chairs, ${boss} let ${worker} go from the joinery.`,
        'furniture store': `With the sofas gathering dust, ${boss} let ${worker} go from the furniture store.`,
        'paper mill': `With too little paper wanted, ${boss} let ${worker} go from the paper mill.`,
        'printing press': `With too few papers to print, ${boss} let ${worker} go from the press.`,
        newsstand: `It was a slow news day, and ${boss} let ${worker} go from the newsstand.`,
        'coffee roaster': `With too few beans wanted, ${boss} let ${worker} go from the roaster.`,
        café: `With the café too quiet, ${boss} let ${worker} go.`,
        shop: `The shop kept losing money, and ${boss} had to let ${worker} go.`,
      }[place];
    case 'fired-by-new-owner':
      return `${boss} took over the ${place} and let ${worker} go.`;
    case 'pay-cut':
      return `${boss} took over the ${place} and cut ${worker}'s pay to ${coins(event.wage)} a day.`;
    case 'quit':
      return `${worker} walked out of ${boss}'s ${place}: ${coins(event.wage)} a day was never going to be enough. The gang pays better.`;
    case 'left':
      return `${worker} left ${boss}'s ${place}, giving up ${coins(event.wage)} a day.`;
  }
}

/** e.g. "After the robbery, Councillor Voss offered to buy Marta's shop for 320 coins. Marta refused." */
function describeWar(event: GangWarEvent, nameOf: (npcId: string) => string): string {
  const town = TOWNS[event.townId]?.name ?? event.townId;
  const attacker = capitalise(event.attackerName);
  const winner = event.side === 'defend' ? event.defenderName : event.attackerName;
  const loser = event.side === 'defend' ? event.attackerName : event.defenderName;
  switch (event.act) {
    case 'declared':
      return `WAR: ${event.attackerName} are coming for ${event.defenderName} in ${town} on day ${event.startsDay ?? '?'}. Shopkeepers are advised to pay, fight, or sell up.`;
    case 'joined':
      return `${capitalise(event.allyName ?? 'a gang')} joined ${winner} in the war for ${town}, out of friendship and ${event.percent ?? 0}% of the turf.`;
    case 'paid-off':
      return `The war for ${town} is off: ${nameOf(event.payerId ?? '')} paid ${event.attackerName} ${coins(event.coins ?? 0)}, and everyone remembered they were friends.`;
    case 'called-off':
      return `The war for ${town} is off: there's nobody left to have it with.`;
    case 'night': {
      const n = event.wrecked?.length ?? 0;
      const score = event.score ?? { attack: 0, defend: 0 };
      const ruins = n > 0 ? ` ${n} ${n === 1 ? 'business' : 'businesses'} lay in ruins by morning. Politicians expressed their deepest sympathy, and an interest.` : '';
      return `War in ${town}, night ${score.attack + score.defend}: ${winner} beat ${loser} (${Math.max(score.attack, score.defend)}-${Math.min(score.attack, score.defend)}).${ruins}`;
    }
    case 'won': {
      const boss = event.loserBossId ? (isPlayer(event.loserBossId) ? ' You were robbed and thrown out.' : ` ${nameOf(event.loserBossId)} won't be needing a pension.`) : '';
      const crew = event.joined ? ` ${event.joined} of the losers now work for the winners, having kindly donated ${coins(event.coins ?? 0)}.` : '';
      return `${event.side === 'defend' ? capitalise(event.defenderName) : attacker} won the war for ${town}. ${capitalise(loser)} are no more.${boss}${crew}`;
    }
  }
}

function describeBuyoutOffer(event: BuyoutOfferEvent, nameOf: (npcId: string) => string): string {
  const who = nameOf(event.ownerId);
  const after: Record<BadNews, string> = {
    wrecked: 'After the wrecking',
    robbed: 'After the robbery',
    betrayed: 'After the police let the gang in',
    'in-debt': `With ${who} in debt`,
  };
  const offer = `${after[event.reason]}, ${event.politicianName} offered to buy ${who}'s ${businessWord(event.marketId)} for ${coins(event.price)}.`;
  return event.accepted ? `${offer} ${who} sold, and lost the home above it.` : `${offer} ${who} refused.`;
}

/** e.g. "Marta paid Officer Pike 40 coins for protection. The officer turned the Tin Street Crew away." */
function describePoliceVisit(event: PoliceVisitEvent, nameOf: (npcId: string) => string): string {
  const paid = `${nameOf(event.ownerId)} paid ${event.officerName} ${coins(event.fee)} for protection.`;
  if (event.lookedAway) {
    return `${paid} But ${event.gangName} paid the officer ${coins(event.bribe)} to look the other way.`;
  }
  const turned = `The officer turned ${event.gangName} away`;
  switch (event.gangReaction) {
    case 'bribe-refused':
      return `${paid} ${turned} and refused their ${event.bribe}-coin bribe.`;
    case 'bribe-accepted':
      return `${paid} ${turned}, but took ${coins(event.bribe)} from them to look the other way next time.`;
    default:
      return `${paid} ${turned}.`;
  }
}

/** "Election day in Ashford: 42 people in town can vote for the mayor and the council." */
function describeElectionDay(event: ElectionDayEvent): string {
  const count = `${event.electors} ${event.electors === 1 ? 'person' : 'people'}`;
  if (event.townId === null) return `Federal election day: ${count} can vote for the County President, from anywhere.`;
  return `Election day in ${TOWNS[event.townId]?.name ?? event.townId}: ${count} in town can vote for the mayor and the council.`;
}

/** " Adverts: Ada Bell 40 coins, Tom Reed 25 coins." Empty if nobody bought any. */
function describeAds(ads: readonly ElectionAds[] | undefined, nameOf: (npcId: string) => string): string {
  return ads && ads.length > 0 ? ` Adverts: ${ads.map((a) => `${nameOf(a.candidateId)} ${coins(a.coins)}`).join(', ')}.` : '';
}

/** Whether a name is how the news says the player. */
const isYou = (name: string) => name.toLowerCase() === 'you';

/** "President Ada Bell is taxing banks (20%) and mines (20%). So far: 400 coins raised, 100 of them kept by the President." */
function describeSpecialTaxes(event: SpecialTaxesEvent, nameOf: (npcId: string) => string): string {
  const name = nameOf(event.ownerId);
  const taxed = event.taxes.map((t) => `${BUSINESS_NAMES[t.kind]} (${t.percent}%)`).join(', ');
  const start = event.taxes.length === 0 ? 'No special taxes just now' : `${isYou(name) ? 'You are' : `President ${name} is`} taxing the profits of: ${taxed}`;
  return `${start}. So far: ${coins(event.raised)} raised, ${event.kept} of them kept by the President.`;
}

/** "Ada Bell is the new County President, with 412 votes. Tom Reed got 301. 3 gangs were paid 450 coins to help out; 21 voters lost an argument with them." */
function describePresidentialElection(event: PresidentialElectionEvent, nameOf: (npcId: string) => string): string {
  if (!event.winner) return 'Nobody stood for County President, so nobody won.';
  const [first, ...rest] = event.tally;
  const name = isYou(nameOf(first.id)) ? 'You' : nameOf(first.id);
  const others = rest.length > 0 ? ` ${rest.map((c) => `${nameOf(c.id)} got ${c.votes}`).join(', ')}.` : ' Nobody else stood.';
  const paid = event.backings.reduce((sum, b) => sum + b.amount, 0);
  const gangs = event.backings.length === 0 ? '' : ` ${event.backings.length === 1 ? '1 gang was' : `${event.backings.length} gangs were`} paid ${coins(paid)} to help out; ${event.lostFights === 1 ? '1 voter' : `${event.lostFights} voters`} lost an argument with them.`;
  const adverts = describeAds(event.ads, nameOf);
  return `${name} ${isYou(name) ? 'are' : 'is'} ${event.winner === event.previous ? 'County President again' : 'the new County President'}, with ${first.votes} ${first.votes === 1 ? 'vote' : 'votes'}.${others}${gangs}${adverts}`;
}

/** "Ashford's council: Ada Bell is mayor. Councillors: Ada Bell, Tom Reed. Voted out: Sam Lowe." */
function describeCouncilElection(event: CouncilElectionEvent, nameOf: (npcId: string) => string): string {
  const town = TOWNS[event.townId]?.name ?? event.townId;
  if (event.winners.length === 0) return `Nobody was elected to the council in ${town}.`;
  const names = event.winners.map(nameOf).join(', ');
  const mayor = event.mayor ? `${nameOf(event.mayor)} ${isYou(nameOf(event.mayor)) ? 'are' : 'is'} mayor of ${town}. ` : '';
  const ousted = event.unseated.length > 0 ? ` Voted out: ${event.unseated.map(nameOf).join(', ')}.` : '';
  const bought = event.supervisor
    ? ` A gang supervised the vote for ${nameOf(event.supervisor.candidateId)}, paid ${coins(event.supervisor.amount)}; ${event.lostFights === 1 ? '1 voter was' : `${event.lostFights} voters were`} made to back them.${event.exposed ? ` The papers got hold of it, and ${event.exposed === 1 ? '1 of them' : `${event.exposed} of them`} voted as they pleased.` : ''}`
    : '';
  const left = [
    ...event.leftGangs.map((id) => `${nameOf(id)} left their gang`),
    ...event.leftForce.map((id) => `${nameOf(id)} left the police`),
  ];
  const adverts = describeAds(event.ads, nameOf);
  const exits = left.length > 0 ? ` ${left.join('; ')}.` : '';
  return `${mayor}Councillors: ${names}.${ousted}${exits}${bought}${adverts}`;
}

/** e.g. "Marta's shop: Sold out, turned away 3 customers. Price raised to 9 coins. Banked 20 coins." */
function describeMarketDay(event: MarketDayEvent, nameOf: (npcId: string) => string): string {
  const sales = event.closed
    ? 'Closed: the building is wrecked.'
    : event.turnedAway > 0
      ? `Sold out, turned away ${event.turnedAway} ${event.turnedAway === 1 ? 'customer' : 'customers'}.`
      : event.sold === 0
        ? 'Nobody bought anything.'
        : `Sold ${items(event.sold)}.`;
  const decision: Record<MarketActionKind, string> = {
    restock: `Restocked with ${items(event.amount)}.`,
    'lower-price': `Price lowered to ${coins(event.amount)}.`,
    'raise-price': `Price raised to ${coins(event.amount)}.`,
    repair: `Called in the builders to repair the building (about ${coins(event.amount)}).`,
    'carry-on': event.closed ? "Can't afford repairs." : 'No changes.',
  };
  const wages = event.wages > 0 ? ` Paid ${coins(event.wages)} in wages.` : '';
  const money =
    event.banked > 0
      ? ` Banked ${coins(event.banked)}.`
      : event.banked < 0
        ? ` Took ${coins(-event.banked)} from savings to cover debts.`
        : '';
  const debt = event.cash < 0 ? ` Now ${coins(-event.cash)} in debt.` : '';
  return `${nameOf(event.ownerId)}'s shop: ${sales} ${decision[event.action]}${wages}${money}${debt}`;
}

/** e.g. "The Tin Street Crew demanded 50 coins from Marta. Marta paid. They'll want 60 next time." */
function describeProtection(event: ProtectionEvent, nameOf: (npcId: string) => string): string {
  const who = nameOf(event.ownerId);
  const gang = event.gangName[0].toUpperCase() + event.gangName.slice(1);
  const start = `${gang} demanded ${coins(event.demand)} from ${who}.`;
  if (event.paid) {
    const next = event.response === 'raise' ? ` They'll want ${coins(event.nextDemand)} next time.` : '';
    return `${start} ${who} paid.${next}`;
  }
  const consequence =
    event.punishment === 'wrecked'
      ? 'They wrecked the shop.'
      : event.punishment
        ? `They stole ${items(event.stolen)} from the shelves.`
        : event.response === 'lower'
          ? `They backed down to ${coins(event.nextDemand)}.`
          : 'They left, for now.';
  return `${start} ${who} refused. ${consequence}`;
}

function describeAssassination(event: AssassinationEvent, nameOf: (id: string) => string): string {
  const { outcome, named, why, gangName } = event;
  const target = nameOf(event.ownerId);
  const hirer = nameOf(event.hirerId);
  const [hunted, sent] = [isPlayer(event.ownerId), isPlayer(event.hirerId)];
  const killer = nameOf(event.assassinId);
  if (why === 'greed') {
    if (outcome === 'robbed') return `${killer}, the assassin you hired, worked out what a tenth was, and came back for the other nine. Everything you had is theirs.`;
    if (outcome === 'killed') return `${killer} did a job for ${target}, thought about the pay all night, and went back for ${target}. ${killer} owns the lot now, and has stopped complaining.`;
    if (outcome === 'stopped') return `${event.officerId ? nameOf(event.officerId) : 'The police'} caught ${killer} about to do away with ${hunted ? 'you' : target}, who had hired them for something similar. ${killer} said the pay was insulting.`;
    return `${killer} did a job for ${hunted ? 'you' : target}, didn’t think much of the pay, and came back for everything. It went badly.${event.savedById && isPlayer(event.savedById) ? ' You saw to that.' : ''}`;
  }
  if (outcome === 'robbed') return `An assassin got the better of you. ${hirer} sent them, and now owns everything you had, down to the teaspoons.`;
  const mine = isPlayer(event.assassinId);
  if (outcome === 'killed' && mine) return `You did it: ${target} is no more. Everything they had belongs to ${hirer}, and ${coins(event.cut)} of it to you. People will never quite forget it.`;
  if (outcome === 'killed') {
    const start = sent ? `The job is done: ${target} is no more.` : why === 'war' ? `Rather than lose a war, ${gangName} sent somebody round to see ${target}. ${target} is no more.` : [`${target} has been assassinated. Nobody saw a thing, and they all saw it at the same time.`, `Somebody had ${target} assassinated. The police are looking for a person, possibly with an animal.`, `${target} has been assassinated, in the middle of a sandwich.`][event.day % 3];
    const cut = event.cut > 0 ? ` (${killer} took ${coins(event.cut)} for it.)` : '';
    return `${start} Everything they had now belongs to ${hirer}${sent ? '' : [', who is being very brave about it', ', who cried for nearly a minute', ', who had already measured the curtains'][(event.day + target.length) % 3]}.${sent ? cut : ''}`;
  }
  const who = mine ? (named ? ` You blurted out that ${hirer} sent you.` : ' You didn’t say who sent you.') : named ? (sent ? ' They told everybody that YOU sent them.' : ` They said ${hirer} sent them.`) : sent ? ' They kept your name out of it.' : ' They wouldn’t say who sent them.';
  if (outcome === 'stopped') return `${event.officerId ? nameOf(event.officerId) : 'The police'} caught ${killer} about to do something terrible to ${hunted ? 'you' : target}.${who}${named ? ' Everybody involved has been fined.' : ''}`;
  if (event.savedById && isPlayer(event.savedById)) return `You stopped ${killer} from assassinating ${target}.${who}`;
  return `${killer} tried to assassinate ${hunted ? 'you' : target}, and lost.${who}`;
}

function describeAvenger(event: AvengerEvent, nameOf: (id: string) => string): string {
  const { victim, told } = event;
  const [friend, killer, hirer] = [nameOf(event.ownerId), nameOf(event.killerId), nameOf(event.hirerId)];
  if (event.hirerId === event.killerId) return `${friend} tracked down whoever killed ${victim}. It was ${killer}, and nobody had even paid for it.`;
  const found = isPlayer(event.killerId) ? `${friend} found you, and asked who paid you to kill ${victim}.` : `${friend} tracked down ${killer}, who killed ${victim}.`;
  if (!told) return `${found} ${isPlayer(event.killerId) ? 'You' : killer} wouldn’t say who paid.`;
  return `${found} It was ${hirer} who paid, and now ${friend} knows it.`;
}

function describeUprising({ act, businesses }: UprisingEvent): string {
  const what = `${businesses} ${businesses === 1 ? 'business' : 'businesses'}`;
  if (act === 'grumbling') return 'People have stopped saying good morning to you. They say you own too much. They have been seen buying torches.';
  if (act === 'calmed') return 'You own a bit less these days, and people have put their torches back in the shed.';
  if (act === 'beaten') return 'The people rose up against you, and you beat them. They have gone to fetch more people.';
  if (act === 'signed') return `You signed ${what} over to the people, for a coin each. Somebody baked you a cake.`;
  return `The people rose up and won. You signed ${what} over to them, for a coin each, in crayon.`;
}

