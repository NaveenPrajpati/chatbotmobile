import { useRouter } from "expo-router";
import React from "react";
import { Text, TouchableOpacity, View } from "react-native";

export default function index() {
  const router = useRouter();
  return (
    <View
      style={{
        flex: 1,
        padding: 10,
        backgroundColor: "white",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      {["ChatBack", "ChatFront"].map((it) => (
        <TouchableOpacity
          key={it}
          style={{
            marginBottom: 5,
            paddingVertical: 10,
            paddingHorizontal: 20,
            borderRadius: 4,
            backgroundColor: "green",
          }}
          onPress={() => {
            router.push(`/${it}`);
          }}
        >
          <Text style={{ color: "white", fontSize: 20, fontWeight: "500" }}>
            {it}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}
