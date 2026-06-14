// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title BookingHandler
 * @notice On-chain booking registry for the Sirius AI Travel Agent.
 *         Hotels are registered by the contract owner (the dApp).
 *         Users (or their agent via delegation) pay USDC to confirm
 *         a booking. Over-booking is prevented with a per-user, per-hotel
 *         mapping.
 */
contract BookingHandler is Ownable {
    IERC20 public immutable usdc;

    // ── State ─────────────────────────────────────────────────────

    /// @notice Registered hotel address → nightly price in USDC (6 decimals)
    mapping(address => uint256) public hotelPrices;

    /// @notice user → hotel → has active booking
    mapping(address => mapping(address => bool)) public bookings;

    /// @notice Unique booking ID counter (on-chain)
    uint256 public nextBookingId;

    /// @notice bookingId → metadata
    mapping(uint256 => Booking) public bookingDetails;

    struct Booking {
        address user;
        address hotel;
        uint256 amount;
        uint256 checkIn;
        uint256 checkOut;
        uint256 timestamp;
    }

    // ── Events ────────────────────────────────────────────────────

    event HotelPriceSet(address indexed hotel, uint256 price);
    event BookingConfirmed(
        uint256 indexed bookingId,
        address indexed user,
        address indexed hotel,
        uint256 amount,
        uint256 timestamp
    );

    // ── Constructor ────────────────────────────────────────────────

    constructor(
        address _usdc,
        address initialOwner
    ) Ownable(initialOwner) {
        usdc = IERC20(_usdc);
    }

    // ── Owner: Manage hotels ──────────────────────────────────────

    function setHotelPrice(
        address hotel,
        uint256 price
    ) external onlyOwner {
        hotelPrices[hotel] = price;
        emit HotelPriceSet(hotel, price);
    }

    function removeHotel(address hotel) external onlyOwner {
        delete hotelPrices[hotel];
    }

    // ── User: Book a hotel ────────────────────────────────────────

    /**
     * @notice Book a hotel by transferring USDC directly.
     *         The caller must have approved this contract to spend USDC.
     */
    function bookHotel(
        address hotel,
        uint256 amount,
        uint256 checkIn,
        uint256 checkOut
    ) external returns (uint256 bookingId) {
        require(hotelPrices[hotel] > 0, "Hotel not registered");
        require(amount >= hotelPrices[hotel], "Insufficient payment");
        require(!bookings[msg.sender][hotel], "Already booked");

        bool transferred = usdc.transferFrom(
            msg.sender,
            address(this),
            amount
        );
        require(transferred, "USDC transfer failed");

        bookings[msg.sender][hotel] = true;
        bookingId = nextBookingId++;

        bookingDetails[bookingId] = Booking({
            user: msg.sender,
            hotel: hotel,
            amount: amount,
            checkIn: checkIn,
            checkOut: checkOut,
            timestamp: block.timestamp
        });

        emit BookingConfirmed(
            bookingId,
            msg.sender,
            hotel,
            amount,
            block.timestamp
        );
    }

    /**
     * @notice Book on behalf of a user via delegation (agent call).
     *         The agent calls this via the 1Shot relayer using the
     *         user's delegation context (EIP-7710).
     */
    function bookWithDelegation(
        address user,
        address hotel,
        uint256 checkIn,
        uint256 checkOut
    ) external returns (uint256 bookingId) {
        uint256 price = hotelPrices[hotel];
        require(price > 0, "Hotel not registered");
        require(!bookings[user][hotel], "Already booked");

        bool transferred = usdc.transferFrom(
            user,
            address(this),
            price
        );
        require(transferred, "USDC transfer failed");

        bookings[user][hotel] = true;
        bookingId = nextBookingId++;

        bookingDetails[bookingId] = Booking({
            user: user,
            hotel: hotel,
            amount: price,
            checkIn: checkIn,
            checkOut: checkOut,
            timestamp: block.timestamp
        });

        emit BookingConfirmed(
            bookingId,
            user,
            hotel,
            price,
            block.timestamp
        );
    }

    // ── View ──────────────────────────────────────────────────────

    function isBooked(
        address user,
        address hotel
    ) external view returns (bool) {
        return bookings[user][hotel];
    }
}
