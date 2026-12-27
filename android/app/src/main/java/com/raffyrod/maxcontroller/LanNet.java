package com.raffyrod.maxcontroller;

final class LanNet {
    private LanNet() {}

    static boolean sameSubnet(String left, String right) {
        if (left == null || right == null) return false;
        int leftDot = left.lastIndexOf('.');
        int rightDot = right.lastIndexOf('.');
        if (leftDot <= 0 || rightDot <= 0) return false;
        return left.substring(0, leftDot).equals(right.substring(0, rightDot));
    }
}
