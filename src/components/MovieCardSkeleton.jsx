// Latausanimaatio, joka näyttää MovieCard-kortin muotoiselta paikkamerkiltä
export default function MovieCardSkeleton() {
  return (
    <div
      className="bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] rounded-xl overflow-hidden shadow-lg flex flex-col animate-pulse"
      aria-hidden="true"
    >
      {/* Juliste */}
      <div className="aspect-[2/3] bg-[#F3EEEB] dark:bg-[#231F22]" />

      {/* Tiedot */}
      <div className="p-4 flex flex-col flex-1 justify-between">
        <div>
          {/* Otsikko */}
          <div className="h-4 w-3/4 rounded bg-[#F3EEEB] dark:bg-[#231F22]" />
          {/* Vuosi */}
          <div className="h-3 w-1/4 rounded bg-[#F3EEEB] dark:bg-[#231F22] mt-2 mb-3" />

          {/* Arviot */}
          <div className="space-y-2 bg-[#FAF7F5] dark:bg-[#231F22]/40 p-2.5 rounded-lg">
            <div className="flex items-center justify-between">
              <div className="h-3 w-12 rounded bg-[#F3EEEB] dark:bg-[#231F22]" />
              <div className="h-3 w-16 rounded bg-[#F3EEEB] dark:bg-[#231F22]" />
            </div>
            <div className="flex items-center justify-between">
              <div className="h-3 w-12 rounded bg-[#F3EEEB] dark:bg-[#231F22]" />
              <div className="h-3 w-16 rounded bg-[#F3EEEB] dark:bg-[#231F22]" />
            </div>
          </div>
        </div>

        {/* Painike */}
        <div className="mt-4 h-8 w-full rounded-lg bg-[#F3EEEB] dark:bg-[#231F22]" />
      </div>
    </div>
  )
}
