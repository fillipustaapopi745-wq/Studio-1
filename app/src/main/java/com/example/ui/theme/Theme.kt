package com.example.ui.theme

import android.os.Build
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext

private val DarkColorScheme =
  darkColorScheme(
    primary = PrismPrimary,
    secondary = PrismSecondary,
    tertiary = PrismTertiary,
    background = PrismBackground,
    surface = PrismSurface,
    surfaceVariant = PrismSurfaceVariant,
    onPrimary = Color.White,
    onSecondary = Color.Black,
    onBackground = PrismOnSurface,
    onSurface = PrismOnSurface,
    onSurfaceVariant = PrismOnSurfaceDim,
  )

@Composable
fun MyApplicationTheme(
  content: @Composable () -> Unit,
) {
  MaterialTheme(
    colorScheme = DarkColorScheme,
    typography = Typography,
    content = content,
  )
}
