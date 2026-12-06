import { catalogItem, mapVehicle } from "@/lib/catalog";
import { catalogVehicle } from "@/lib/serialize";
import { syncVehicleToTrips } from "@/lib/resourceSync";

export const dynamic = "force-dynamic";

const { GET, PUT, DELETE } = catalogItem({
  model: "vehicle",
  mapBody: mapVehicle,
  // Details (never prices) follow into the agency's open trips.
  afterUpdate: syncVehicleToTrips,
  serialize: catalogVehicle,
});
export { GET, PUT, DELETE };
