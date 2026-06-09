package com.adm.sdk

/**
 * Optional debug-only metadata holder.
 * Integrate in Application.onCreate for improved Compose/XML source mapping.
 */
object AdmMetadata {
    data class SourceRef(val file: String, val line: Int, val tag: String? = null)

    private val refs = mutableMapOf<String, SourceRef>()

    fun register(testTag: String, file: String, line: Int) {
        refs[testTag] = SourceRef(file, line, testTag)
    }

    fun lookup(testTag: String): SourceRef? = refs[testTag]
}
