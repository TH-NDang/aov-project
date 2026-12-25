package com.wikiaov.hero.internal.shop.domain;

/**
 * How a skin is obtained in a market on a given day (03, hero shop). Only a voucher skin has a price, only an event skin
 * a name.
 */
public enum SkinAcquisitionMethod {
    VOUCHER,
    EVENT,
    NOT_OPEN,
    OTHER,
    /** Checked: the market never got the skin (ADR-072), unlike {@link #NOT_OPEN}, which only stops offering it. */
    NOT_RELEASED,
    /** The market has the skin, but how to get it is not known. */
    UNKNOWN
}
