package com.Bitemap.Backend.vendor;

import com.Bitemap.Backend.menu.MenuAvailability;
import java.math.BigDecimal;
import java.util.List;

public record VendorProfile(Long id, String name, String category, String location, List<MenuItem> menu, BigDecimal averageRating, long reviewCount, TruckAvailabilityService.Availability availability) {
	public record MenuItem(long id, String name, String description, BigDecimal price, boolean available,
			String imagePreset, boolean hasCustomImage, MenuAvailability status) {}
}
