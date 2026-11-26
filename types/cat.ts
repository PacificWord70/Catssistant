export interface Vet {
  name: string
  phone: string
  address: string
}

export type CoatLength = 'Hairless' | 'Short' | 'Medium' | 'Long' | 'Unknown'
/** The cat's base coat colour. Tints the avatar's body layer. */
export type CoatColor =
  | 'Black'
  | 'White'
  | 'Gray'
  | 'Orange'
  | 'Brown'
  | 'Cream'
  | 'Silver'
  | 'Chocolate'
  | 'Lilac'
/** Markings drawn over the base colour. 'Solid' means no overlay. */
export type CoatPattern = 'Solid' | 'Tabby' | 'Calico' | 'Tortoiseshell' | 'Tuxedo' | 'Colorpoint'
export type EnergyLevel = 'Low' | 'Medium' | 'High' | 'Unknown'
export type PreyDrive = 'Mouse' | 'Bird' | 'Bug' | 'Unknown'
export type HuntingLocation = 'Indoor' | 'Outdoor'
export type YesNoUnknown = 'Yes' | 'No' | 'Unknown'
/** Derived from birthday rather than stored, since it changes on its own. */
export type LifeStage = 'Kitten' | 'Adult' | 'Senior'

export interface Cat {
  id: string
  name: string
  breed: string[]
  birthday?: string
  photoUrl?: string
  weight?: number
  weightUnit: 'lbs' | 'kg'
  color?: CoatColor
  pattern?: CoatPattern
  coatLength?: CoatLength
  chipId?: string
  locationCountry?: string
  locationRegion?: string
  locationCity?: string
  vet?: Vet
  personality?: string
  energyLevel?: EnergyLevel
  huntingPreyDrive?: PreyDrive[]
  huntingLocation?: HuntingLocation[]
  likesElectronicToys?: YesNoUnknown
  knownIllnesses?: string[]
  notes?: string
  createdAt: string
  /**
   * When this record was last saved, as an ISO timestamp. Stamped by the save
   * function in lib/, never by a form. Records saved before it existed have
   * none; anything comparing ages reads `updatedAt ?? createdAt`
   * (see `lastChanged` in lib/backup.ts) rather than inventing a time for them.
   */
  updatedAt?: string
  /**
   * The household this record belongs to, stamped on save. Absent means this
   * browser's household. See lib/household.ts for the rules that keep it a
   * label and nothing more.
   */
  householdId?: string
}
