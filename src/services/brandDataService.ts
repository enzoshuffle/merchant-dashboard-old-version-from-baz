import { fetchBrandNamesFromGroupTotals } from "@/utils/csvDataService";

export interface BrandImpactData {
  totalUsers: number;
  newUsersCount: number;
  existingUsersCount: number;
  reactivatedUsersCount: number;
  newSpend: number;
  existingSpend: number;
  reactivatedSpend: number;
  totalSpend: number;
  cappedAmount: number;
  avgAmountBefore: number;
  avgAmountAfter: number;
  medianAmountBefore: number;
  medianAmountAfter: number;
  avgFreqBeforePerWeek: number;
  avgFreqAfterPerWeek: number;
  avgFreqChangeRatio: number;
  medianFreqBeforePerWeek: number;
  medianFreqAfterPerWeek: number;
  medianFreqChangeRatio: number;
  totalValueBeforePerMonth: number;
  totalValueAfterPerMonth: number;
  changeInTotalValue: number;
}

export interface BrandData {
  brandName: string;
  data: BrandImpactData;
}

export const loadBrandData = async (
  brandName: string
): Promise<BrandData | null> => {
  try {
    // Convert brand name to filename format (lowercase, underscores for spaces)
    const filename = brandName
      .toLowerCase()
      .replace(/\s+/g, "_")
      .replace(/[^a-z0-9_]/g, "");
    const csvPath = `/data/overall_impact_stats/${filename}_overall_impact_stats.csv`;

    const response = await fetch(csvPath);
    if (!response.ok) {
      console.warn(`Brand data not found for: ${brandName} (${csvPath})`);
      return null;
    }

    const csvText = await response.text();
    const lines = csvText.trim().split("\n");

    if (lines.length < 2) {
      console.warn(`Invalid CSV format for: ${brandName}`);
      return null;
    }

    const headers = lines[0].split(",");
    const values = lines[1].split(",");

    // Create data object from CSV
    const data: BrandImpactData = {
      totalUsers: parseFloat(values[0]) || 0,
      newUsersCount: parseFloat(values[1]) || 0,
      existingUsersCount: parseFloat(values[2]) || 0,
      reactivatedUsersCount: parseFloat(values[3]) || 0,
      newSpend: parseFloat(values[4]) || 0,
      existingSpend: parseFloat(values[5]) || 0,
      reactivatedSpend: parseFloat(values[6]) || 0,
      totalSpend: parseFloat(values[7]) || 0,
      cappedAmount: parseFloat(values[8]) || 0,
      avgAmountBefore: parseFloat(values[9]) || 0,
      avgAmountAfter: parseFloat(values[10]) || 0,
      medianAmountBefore: parseFloat(values[11]) || 0,
      medianAmountAfter: parseFloat(values[12]) || 0,
      avgFreqBeforePerWeek: parseFloat(values[13]) || 0,
      avgFreqAfterPerWeek: parseFloat(values[14]) || 0,
      avgFreqChangeRatio: parseFloat(values[15]) || 0,
      medianFreqBeforePerWeek: parseFloat(values[16]) || 0,
      medianFreqAfterPerWeek: parseFloat(values[17]) || 0,
      medianFreqChangeRatio: parseFloat(values[18]) || 0,
      totalValueBeforePerMonth: parseFloat(values[19]) || 0,
      totalValueAfterPerMonth: parseFloat(values[20]) || 0,
      changeInTotalValue: parseFloat(values[21]) || 0,
    };

    return {
      brandName,
      data,
    };
  } catch (error) {
    console.error(`Error loading brand data for ${brandName}:`, error);
    return null;
  }
};

export const getBrandsForMerchant = async (
  loanEntityName: string
): Promise<string[]> => {
  try {
    // Use the existing brand mapping system
    const brandNames = await fetchBrandNamesFromGroupTotals(loanEntityName);
    console.log(
      "🔍 [BRAND-SERVICE] Found brands from group totals:",
      brandNames
    );

    return brandNames;
  } catch (error) {
    console.error("Error fetching brands for loan entity:", error);
    return [];
  }
};

export const getAllAvailableBrands = async (): Promise<string[]> => {
  try {
    // This would ideally be a manifest file, but for now we'll use a hardcoded list
    // based on the files we know exist
    const brands = [
      "Pot Kettle Black",
      "Diecast",
      "Maray",
      "Bundobust",
      "Fort Coffee",
      "Pollen Bakery",
      "The Freemount",
      "The Wayfarer",
      "Three Piggies",
      "Affleck & Brown",
      "Ambers",
      "Another Heart To Feed",
      "Belzan",
      "Bold Street Coffee",
      "Bunny Jacksons",
      "Bunnys Country Club",
      "Bunnys Karaoke",
      "Bunnys Outpost",
      "Climat",
      "Detroit Slims",
      "Dogtown",
      "Dougs",
      "El Bandito",
      "Foundation Coffee House",
      "Glorias",
      "Half Dozen Other",
      "Invisible Wind Factory",
      "Junior Jacksons",
      "Junkyard Golf Club Liverpool",
      "Junkyard Golf Club Manchester",
      "Kazimier Garden",
      "Lorettas Parkside Tavern",
      "Lost Cat",
      "Madre",
      "Manolo",
      "Maricarmen",
      "Medlock Canteen",
      "Motel",
      "Nells Pizza",
      "Nightcap",
      "Nord",
      "Petit Cafe",
      "Pogue Mahone",
      "Queens Wine Bar & Bistro",
      "Ramona",
      "Red Light",
      "Salon Madre",
      "Salt Dogs Slims",
      "Teddys",
      "The Hightown Inn",
      "The One Oclock Gun",
      "Trof",
      "Wolf At The Door",
    ];

    return brands;
  } catch (error) {
    console.error("Error getting available brands:", error);
    return [];
  }
};
